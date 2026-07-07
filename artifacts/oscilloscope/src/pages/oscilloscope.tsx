import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'wouter';
import { 
  useSimulateWaveform, 
  useAnalyzeWaveform, 
  useClassifyWaveform,
  useDetectFaults,
  useCreateExperiment,
  SimulateWaveformRequestSignalType,
  SimulateWaveformRequestFaultType
} from '@workspace/api-client-react';
import type { 
  WaveformResponse, 
  DspAnalysisResult, 
  WaveformClassification,
  FaultDetectionResult
} from '@workspace/api-client-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Play, Square, Save, BrainCircuit, AlertTriangle, ActivitySquare, Cpu, Zap } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, BarChart, Bar, AreaChart, Area } from 'recharts';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

// Format helpers
const formatFreq = (hz: number) => {
  if (hz >= 1000000) return `${(hz / 1000000).toFixed(2)} MHz`;
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  return `${hz.toFixed(2)} Hz`;
};

const formatTime = (sec: number) => {
  if (sec < 0.001) return `${(sec * 1000000).toFixed(2)} µs`;
  if (sec < 1) return `${(sec * 1000).toFixed(2)} ms`;
  return `${sec.toFixed(2)} s`;
};

const formatVoltage = (v: number) => {
  if (Math.abs(v) < 0.001) return `${(v * 1000).toFixed(2)} mV`;
  return `${v.toFixed(2)} V`;
};

export default function Oscilloscope() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Scope State
  const [isRunning, setIsRunning] = useState(true);
  const [triggerMode, setTriggerMode] = useState<'auto'|'normal'>('auto');
  
  // Waveform Parameters
  const [signalType, setSignalType] = useState<SimulateWaveformRequestSignalType>('sine');
  const [frequency, setFrequency] = useState(1000); // Hz
  const [amplitude, setAmplitude] = useState(5); // V
  const [offset, setOffset] = useState(0); // V
  const [noiseLevel, setNoiseLevel] = useState(0);
  const [dutyCycle, setDutyCycle] = useState(0.5);
  const [faultType, setFaultType] = useState<SimulateWaveformRequestFaultType>('none');
  const [faultSeverity, setFaultSeverity] = useState(0.5);
  
  // Acquisition settings
  const [timebase, setTimebase] = useState(0.001); // 1ms per division (approx)
  const [sampleRate, setSampleRate] = useState(100000); // 100kS/s
  
  // Data state
  const [waveform, setWaveform] = useState<WaveformResponse | null>(null);
  const [analysis, setAnalysis] = useState<DspAnalysisResult | null>(null);
  const [classification, setClassification] = useState<WaveformClassification | null>(null);
  const [faults, setFaults] = useState<FaultDetectionResult | null>(null);
  const [plotData, setPlotData] = useState<any[]>([]);
  const [fftData, setFftData] = useState<any[]>([]);

  // Mutations
  const simulateMutation = useSimulateWaveform();
  const analyzeMutation = useAnalyzeWaveform();
  const classifyMutation = useClassifyWaveform();
  const detectFaultsMutation = useDetectFaults();
  const saveMutation = useCreateExperiment();

  // Refs for auto-update interval
  const updateIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch waveform
  const fetchWaveform = async () => {
    // Calculate duration based on timebase to show ~10 periods or timebase window
    const duration = Math.max(10 / frequency, timebase * 10);
    
    try {
      const result = await simulateMutation.mutateAsync({
        data: {
          signalType,
          frequency,
          amplitude,
          sampleRate,
          duration,
          dutyCycle: signalType === 'square' || signalType === 'pwm' ? dutyCycle : undefined,
          noiseLevel: noiseLevel > 0 ? noiseLevel : undefined,
          dcOffset: offset !== 0 ? offset : undefined,
          faultType: faultType !== 'none' ? faultType : undefined,
          faultSeverity: faultType !== 'none' ? faultSeverity : undefined
        }
      });
      
      setWaveform(result);
      
      // Transform for Recharts
      if (result.samples && result.timestamps) {
        const pd = result.samples.map((val, i) => ({
          time: result.timestamps![i],
          timeMs: result.timestamps![i] * 1000,
          voltage: val
        }));
        
        // Decimate for rendering if too many points
        const renderData = pd.length > 2000 
          ? pd.filter((_, i) => i % Math.ceil(pd.length / 2000) === 0)
          : pd;
          
        setPlotData(renderData);
      }

      // Auto-analyze
      if (result.samples) {
        const dspResult = await analyzeMutation.mutateAsync({
          data: {
            samples: result.samples,
            sampleRate: result.sampleRate
          }
        });
        setAnalysis(dspResult);
        
        if (dspResult.fftFrequencies && dspResult.fftMagnitudes) {
          const fft = [];
          // Only show up to 10th harmonic or relevant bandwidth
          const maxFreqIdx = dspResult.fftFrequencies.findIndex(f => f > frequency * 10);
          const limitIdx = maxFreqIdx > 0 ? maxFreqIdx : Math.min(500, dspResult.fftFrequencies.length);
          
          for (let i = 0; i < limitIdx; i++) {
            fft.push({
              freq: dspResult.fftFrequencies[i],
              mag: dspResult.fftMagnitudes[i],
              magDb: 20 * Math.log10(Math.max(1e-10, dspResult.fftMagnitudes[i]))
            });
          }
          setFftData(fft);
        }
        
        // Clear AI states on new acquisition parameters to avoid stale data
        setClassification(null);
        setFaults(null);
      }
    } catch (err) {
      console.error("Acquisition failed", err);
    }
  };

  // Run acquisition loop
  useEffect(() => {
    if (isRunning) {
      fetchWaveform(); // Initial fetch
      // Only set interval if trigger mode is auto
      if (triggerMode === 'auto') {
        updateIntervalRef.current = setInterval(fetchWaveform, 2000); // 2s refresh
      }
    }
    
    return () => {
      if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);
    };
  }, [
    isRunning, triggerMode, signalType, frequency, amplitude, offset, 
    noiseLevel, dutyCycle, faultType, faultSeverity, timebase, sampleRate
  ]);

  // Actions
  const handleToggleRun = () => setIsRunning(!isRunning);
  
  const handleSingleSeq = () => {
    setIsRunning(false);
    fetchWaveform();
  };

  const handleClassify = async () => {
    if (!waveform || !analysis) return;
    try {
      const result = await classifyMutation.mutateAsync({
        data: {
          samples: waveform.samples,
          sampleRate: waveform.sampleRate,
          analysisResult: analysis
        }
      });
      setClassification(result);
      toast({ title: "AI Classification Complete", description: `Identified as: ${result.signalType}` });
    } catch (err) {
      toast({ title: "Classification Failed", variant: "destructive" });
    }
  };

  const handleDetectFaults = async () => {
    if (!waveform || !analysis) return;
    try {
      const result = await detectFaultsMutation.mutateAsync({
        data: {
          samples: waveform.samples,
          sampleRate: waveform.sampleRate,
          analysisResult: analysis
        }
      });
      setFaults(result);
      toast({ 
        title: "Fault Detection Complete", 
        description: result.faults.length > 0 ? `Detected ${result.faults.length} issues` : "Signal is healthy",
        variant: result.faults.length > 0 ? "destructive" : "default"
      });
    } catch (err) {
      toast({ title: "Fault Detection Failed", variant: "destructive" });
    }
  };

  const handleSave = async () => {
    if (!waveform || !analysis) return;
    try {
      const name = `${signalType.toUpperCase()} ${formatFreq(frequency)}`;
      const result = await saveMutation.mutateAsync({
        data: {
          name,
          signalType,
          frequency,
          amplitude,
          sampleRate: waveform.sampleRate,
          duration: waveform.duration,
          samplesJson: JSON.stringify(waveform.samples),
          analysisJson: JSON.stringify(analysis),
          classificationJson: classification ? JSON.stringify(classification) : undefined,
          faultsJson: faults ? JSON.stringify(faults) : undefined,
          notes: "Captured from Oscilloscope interface."
        }
      });
      toast({ title: "Capture Saved", description: "Experiment stored in memory." });
      setLocation(`/experiments/${result.id}`);
    } catch (err) {
      toast({ title: "Save Failed", variant: "destructive" });
    }
  };

  // Recharts custom tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background border border-border p-2 font-mono text-xs shadow-lg">
          <div className="text-muted-foreground">{`Time: ${Number(label).toFixed(2)} ms`}</div>
          <div className="text-primary">{`Voltage: ${Number(payload[0].value).toFixed(3)} V`}</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex h-full p-4 gap-4 overflow-hidden max-w-[1600px] mx-auto">
      
      {/* Left Panel: Scope Display & Controls */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        
        {/* Main Display CRT */}
        <Card className="flex-1 bg-black border-border crt-border overflow-hidden flex flex-col relative rounded-lg">
          <div className="absolute inset-0 pointer-events-none grid grid-cols-10 grid-rows-8 opacity-20 z-0">
            {Array.from({ length: 80 }).map((_, i) => (
              <div key={i} className="border-[0.5px] border-primary border-dashed"></div>
            ))}
          </div>
          
          <div className="h-8 bg-secondary/30 flex items-center px-4 justify-between font-mono text-xs text-primary z-10 border-b border-border/30">
            <div className="flex gap-4">
              <span>{isRunning ? <span className="animate-pulse">▶ RUN</span> : <span>■ STOP</span>}</span>
              <span>CH1 <Badge variant="outline" className="text-[10px] py-0 h-4 rounded-none border-primary text-primary ml-1">AC</Badge></span>
              <span>{formatVoltage(amplitude)}/div</span>
              <span>{formatTime(timebase)}/div</span>
            </div>
            <div className="flex gap-4 opacity-70">
              <span>TRIG: {triggerMode.toUpperCase()}</span>
              <span>f: {analysis ? formatFreq(analysis.frequency) : '---'}</span>
            </div>
          </div>

          <div className="flex-1 relative z-10 p-2">
            {simulateMutation.isPending && !plotData.length ? (
              <div className="absolute inset-0 flex items-center justify-center font-mono text-primary animate-pulse">
                ACQUIRING...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={plotData} margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                  <XAxis 
                    dataKey="timeMs" 
                    type="number" 
                    domain={['dataMin', 'dataMax']} 
                    hide 
                  />
                  <YAxis 
                    domain={[-amplitude * 1.5 + offset, amplitude * 1.5 + offset]} 
                    hide 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="voltage" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                    style={{ filter: 'drop-shadow(0 0 3px hsl(var(--primary)))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          
          {/* Measure bar bottom */}
          <div className="h-10 bg-secondary/30 flex items-center px-4 gap-6 font-mono text-[11px] text-primary/80 z-10 border-t border-border/30 overflow-x-auto">
            {analysis ? (
              <>
                <div>Vpp: <span className="text-primary">{formatVoltage(analysis.peakToPeak)}</span></div>
                <div>Vavg: <span className="text-primary">{formatVoltage(analysis.avgVoltage)}</span></div>
                <div>Vrms: <span className="text-primary">{formatVoltage(analysis.rmsVoltage)}</span></div>
                <div>Freq: <span className="text-primary">{formatFreq(analysis.frequency)}</span></div>
                <div>Prd: <span className="text-primary">{formatTime(analysis.period)}</span></div>
              </>
            ) : (
              <div>No measurements available</div>
            )}
          </div>
        </Card>

        {/* Secondary Display (FFT or DSP) */}
        <Card className="h-64 bg-card border-border crt-border flex flex-col overflow-hidden shrink-0">
          <Tabs defaultValue="fft" className="flex-1 flex flex-col">
            <div className="flex items-center justify-between px-2 pt-2">
              <TabsList className="bg-background h-7">
                <TabsTrigger value="fft" className="text-xs font-mono h-6 data-[state=active]:bg-primary/20 data-[state=active]:text-primary">FFT SPECTRUM</TabsTrigger>
                <TabsTrigger value="dsp" className="text-xs font-mono h-6 data-[state=active]:bg-primary/20 data-[state=active]:text-primary">DSP MEASUREMENTS</TabsTrigger>
              </TabsList>
            </div>
            
            <TabsContent value="fft" className="flex-1 m-0 p-2 relative h-full">
              {!analysis ? (
                <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-muted-foreground">WAITING FOR DATA</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={fftData} margin={{ top: 10, right: 10, bottom: 20, left: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis 
                      dataKey="freq" 
                      type="number"
                      domain={[0, 'dataMax']}
                      tickFormatter={(val) => formatFreq(val)}
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    />
                    <YAxis 
                      dataKey="mag"
                      scale="log"
                      domain={['auto', 'auto']}
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fontSize: 10, fontFamily: 'monospace' }}
                      tickFormatter={(val) => val.toExponential(1)}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="mag" 
                      stroke="hsl(var(--chart-4))" 
                      fill="hsl(var(--chart-4)/0.2)" 
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </TabsContent>
            
            <TabsContent value="dsp" className="flex-1 m-0 p-0 h-full overflow-hidden">
               <ScrollArea className="h-full px-4 py-2">
                 {analysis ? (
                   <div className="grid grid-cols-2 md:grid-cols-4 gap-y-2 gap-x-4 font-mono text-xs">
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">Frequency</div>
                       <div className="text-primary font-bold">{formatFreq(analysis.frequency)}</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">Period</div>
                       <div className="text-primary font-bold">{formatTime(analysis.period)}</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">Peak-to-Peak</div>
                       <div className="text-primary font-bold">{formatVoltage(analysis.peakToPeak)}</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">RMS Voltage</div>
                       <div className="text-primary font-bold">{formatVoltage(analysis.rmsVoltage)}</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">Duty Cycle</div>
                       <div className="text-primary font-bold">{(analysis.dutyCycle * 100).toFixed(1)} %</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">Rise Time</div>
                       <div className="text-primary font-bold">{formatTime(analysis.riseTime)}</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">THD</div>
                       <div className="text-primary font-bold">{analysis.thd.toFixed(2)} %</div>
                     </div>
                     <div className="space-y-1 p-2 bg-background border border-border rounded">
                       <div className="text-muted-foreground">SNR</div>
                       <div className="text-primary font-bold">{analysis.snr.toFixed(1)} dB</div>
                     </div>
                   </div>
                 ) : (
                   <div className="h-full flex items-center justify-center font-mono text-xs text-muted-foreground">NO DSP DATA</div>
                 )}
               </ScrollArea>
            </TabsContent>
          </Tabs>
        </Card>
      </div>

      {/* Right Panel: Controls & AI */}
      <div className="w-80 flex flex-col gap-4 shrink-0 overflow-y-auto pr-1">
        
        {/* Run Controls */}
        <div className="flex gap-2">
          <Button 
            className={`flex-1 font-mono ${isRunning ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground' : 'bg-primary hover:bg-primary/90 text-primary-foreground'}`}
            onClick={handleToggleRun}
          >
            {isRunning ? <><Square className="w-4 h-4 mr-2" /> STOP</> : <><Play className="w-4 h-4 mr-2" /> RUN</>}
          </Button>
          <Button variant="outline" className="flex-1 font-mono bg-card" onClick={handleSingleSeq}>
            SINGLE SEQ
          </Button>
        </div>

        {/* Preset Examples */}
        <Card className="bg-card border-border crt-border">
          <CardHeader className="p-3 border-b border-border/50 pb-2">
            <CardTitle className="text-sm font-mono text-primary flex items-center gap-2">
              <Zap className="w-4 h-4" /> PRESETS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 grid grid-cols-2 gap-2">
            {[
              { label: '1 kHz Sine', signal: 'sine' as const, freq: 1000, amp: 5, noise: 0, duty: 0.5, fault: 'none' as const },
              { label: '440 Hz Audio', signal: 'sine' as const, freq: 440, amp: 3, noise: 0.05, duty: 0.5, fault: 'none' as const },
              { label: '10 kHz Square', signal: 'square' as const, freq: 10000, amp: 3.3, noise: 0, duty: 0.5, fault: 'none' as const },
              { label: 'PWM 30%', signal: 'pwm' as const, freq: 5000, amp: 5, noise: 0, duty: 0.3, fault: 'none' as const },
              { label: 'Sawtooth 2 kHz', signal: 'sawtooth' as const, freq: 2000, amp: 4, noise: 0, duty: 0.5, fault: 'none' as const },
              { label: 'Triangle 500 Hz', signal: 'triangle' as const, freq: 500, amp: 6, noise: 0, duty: 0.5, fault: 'none' as const },
              { label: 'Clipped Amp ⚠', signal: 'sine' as const, freq: 1000, amp: 8, noise: 0, duty: 0.5, fault: 'clipping' as const },
              { label: 'Ground Loop ⚠', signal: 'sine' as const, freq: 1000, amp: 2, noise: 0.3, duty: 0.5, fault: 'groundLoop' as const },
            ].map(preset => (
              <Button
                key={preset.label}
                variant="outline"
                size="sm"
                className="font-mono text-[10px] h-7 px-2 border-border/60 text-muted-foreground hover:border-primary hover:text-primary truncate"
                onClick={() => {
                  setSignalType(preset.signal);
                  setFrequency(preset.freq);
                  setAmplitude(preset.amp);
                  setNoiseLevel(preset.noise);
                  setDutyCycle(preset.duty);
                  setFaultType(preset.fault);
                  setFaultSeverity(0.6);
                }}
              >
                {preset.label}
              </Button>
            ))}
          </CardContent>
        </Card>

        {/* Function Generator Controls */}
        <Card className="bg-card border-border crt-border">
          <CardHeader className="p-3 border-b border-border/50 pb-2">
            <CardTitle className="text-sm font-mono text-primary flex items-center gap-2">
              <ActivitySquare className="w-4 h-4" /> FUNCTION GENERATOR
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            
            <div className="space-y-2">
              <Label className="text-xs font-mono text-muted-foreground">SIGNAL TYPE</Label>
              <Select value={signalType} onValueChange={(v: any) => setSignalType(v)}>
                <SelectTrigger className="font-mono text-xs h-8 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sine">Sine Wave</SelectItem>
                  <SelectItem value="square">Square Wave</SelectItem>
                  <SelectItem value="triangle">Triangle Wave</SelectItem>
                  <SelectItem value="sawtooth">Sawtooth Wave</SelectItem>
                  <SelectItem value="pwm">PWM Signal</SelectItem>
                  <SelectItem value="noise">White Noise</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-mono text-muted-foreground">FREQUENCY</Label>
                <span className="text-xs font-mono text-primary">{formatFreq(frequency)}</span>
              </div>
              <div className="flex gap-2">
                <Slider 
                  value={[Math.log10(frequency)]} 
                  min={0} max={6} step={0.1}
                  onValueChange={([v]) => setFrequency(Math.pow(10, v))}
                  className="flex-1"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-mono text-muted-foreground">AMPLITUDE</Label>
                <span className="text-xs font-mono text-primary">{formatVoltage(amplitude)}</span>
              </div>
              <Slider 
                value={[amplitude]} 
                min={0.1} max={20} step={0.1}
                onValueChange={([v]) => setAmplitude(v)}
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-mono text-muted-foreground">NOISE LEVEL</Label>
                <span className="text-xs font-mono text-primary">{noiseLevel.toFixed(2)} V</span>
              </div>
              <Slider 
                value={[noiseLevel]} 
                min={0} max={5} step={0.1}
                onValueChange={([v]) => setNoiseLevel(v)}
              />
            </div>

            {(signalType === 'square' || signalType === 'pwm') && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-mono text-muted-foreground">DUTY CYCLE</Label>
                  <span className="text-xs font-mono text-primary">{(dutyCycle * 100).toFixed(0)}%</span>
                </div>
                <Slider 
                  value={[dutyCycle]} 
                  min={0.01} max={0.99} step={0.01}
                  onValueChange={([v]) => setDutyCycle(v)}
                />
              </div>
            )}
            
            <div className="space-y-2 pt-2 border-t border-border/50">
              <Label className="text-xs font-mono text-muted-foreground">FAULT INJECTION</Label>
              <Select value={faultType} onValueChange={(v: any) => setFaultType(v)}>
                <SelectTrigger className="font-mono text-xs h-8 bg-background border-chart-5 text-chart-5 focus:ring-chart-5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Normal Operation</SelectItem>
                  <SelectItem value="clipping">Amplifier Clipping</SelectItem>
                  <SelectItem value="aliasing">ADC Aliasing</SelectItem>
                  <SelectItem value="groundLoop">Ground Loop Hum (50/60Hz)</SelectItem>
                  <SelectItem value="saturation">Transformer Saturation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
          </CardContent>
        </Card>

        {/* AI & Memory Controls */}
        <Card className="bg-card border-border crt-border">
          <CardHeader className="p-3 border-b border-border/50 pb-2">
            <CardTitle className="text-sm font-mono text-chart-4 flex items-center gap-2">
              <BrainCircuit className="w-4 h-4" /> AI ANALYSIS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            
            <Button 
              className="w-full font-mono bg-chart-4 hover:bg-chart-4/90 text-white justify-start"
              onClick={handleClassify}
              disabled={classifyMutation.isPending || !analysis}
            >
              <BrainCircuit className="w-4 h-4 mr-3" />
              {classifyMutation.isPending ? 'CLASSIFYING...' : 'CLASSIFY SIGNAL'}
            </Button>
            
            {classification && (
              <div className="p-2 bg-background border border-chart-4/30 rounded text-xs font-mono space-y-1">
                <div className="text-chart-4 font-bold">{classification.signalType.toUpperCase()}</div>
                <div className="text-muted-foreground line-clamp-2" title={classification.explanation}>
                  {classification.explanation}
                </div>
                <div className="text-xs text-primary pt-1">
                  Conf: {(classification.confidence * 100).toFixed(1)}%
                </div>
              </div>
            )}
            
            <Button 
              className="w-full font-mono bg-chart-5 hover:bg-chart-5/90 text-white justify-start"
              onClick={handleDetectFaults}
              disabled={detectFaultsMutation.isPending || !analysis}
            >
              <AlertTriangle className="w-4 h-4 mr-3" />
              {detectFaultsMutation.isPending ? 'SCANNING...' : 'DETECT FAULTS'}
            </Button>

            {faults && (
              <div className={`p-2 bg-background border rounded text-xs font-mono space-y-2 ${faults.faults.length > 0 ? 'border-destructive/50' : 'border-primary/50'}`}>
                <div className="flex justify-between items-center">
                  <span className={faults.faults.length > 0 ? 'text-destructive font-bold' : 'text-primary font-bold'}>
                    STATUS: {faults.overallHealth.toUpperCase()}
                  </span>
                </div>
                {faults.faults.length > 0 ? (
                  <div className="space-y-2">
                    {faults.faults.map((f, i) => (
                      <div key={i} className="border-t border-border/50 pt-1 mt-1">
                        <div className="text-destructive font-bold">{f.name}</div>
                        <div className="text-muted-foreground line-clamp-2">{f.cause}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-muted-foreground">No anomalies detected.</div>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-border/50">
              <Button 
                variant="outline"
                className="w-full font-mono border-primary text-primary hover:bg-primary/10"
                onClick={handleSave}
                disabled={saveMutation.isPending || !waveform}
              >
                <Save className="w-4 h-4 mr-3" />
                {saveMutation.isPending ? 'SAVING...' : 'SAVE TO MEMORY'}
              </Button>
            </div>
            
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
