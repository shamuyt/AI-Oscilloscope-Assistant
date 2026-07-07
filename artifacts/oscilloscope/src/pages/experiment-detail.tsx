import React, { useMemo } from 'react';
import { useParams, Link } from 'wouter';
import { useGetExperiment } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ActivitySquare, BrainCircuit, AlertTriangle, FileText } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

export default function ExperimentDetail() {
  const { id } = useParams();
  const expId = id ? parseInt(id, 10) : 0;
  
  const { data: exp, isLoading, isError } = useGetExperiment(expId, {
    query: { enabled: !!expId }
  });

  const parsedData = useMemo(() => {
    if (!exp) return null;
    
    let samples = null;
    let analysis = null;
    let classification = null;
    let faults = null;

    try { if (exp.samplesJson) samples = JSON.parse(exp.samplesJson); } catch (e) {}
    try { if (exp.analysisJson) analysis = JSON.parse(exp.analysisJson); } catch (e) {}
    try { if (exp.classificationJson) classification = JSON.parse(exp.classificationJson); } catch (e) {}
    try { if (exp.faultsJson) faults = JSON.parse(exp.faultsJson); } catch (e) {}

    // Transform samples for Recharts
    let plotData = [];
    if (samples && Array.isArray(samples)) {
      const timeStep = 1 / (exp.sampleRate || 100000);
      const fullData = samples.map((val: number, i: number) => ({
        time: i * timeStep * 1000, // ms
        voltage: val
      }));
      // Decimate
      plotData = fullData.length > 2000 
        ? fullData.filter((_: any, i: number) => i % Math.ceil(fullData.length / 2000) === 0)
        : fullData;
    }

    return { samples, analysis, classification, faults, plotData };
  }, [exp]);

  if (isLoading) {
    return (
      <div className="p-8 space-y-6 max-w-7xl mx-auto h-full">
        <Skeleton className="h-10 w-32 mb-6" />
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (isError || !exp || !parsedData) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Record Not Found</h2>
          <Link href="/experiments">
            <Button variant="outline" className="font-mono mt-4">BACK TO DIRECTORY</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <Link href="/experiments">
            <Button variant="ghost" size="icon" className="hover:bg-secondary">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-mono font-bold text-foreground flex items-center gap-3">
              {exp.name}
              <Badge variant="outline" className="font-mono text-primary border-primary rounded-none">
                EXP-{exp.id.toString().padStart(4, '0')}
              </Badge>
            </h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">
              Captured: {new Date(exp.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0 overflow-y-auto pb-8">
        
        {/* Main waveform view */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <Card className="bg-black border-border crt-border overflow-hidden h-[400px] flex flex-col relative shrink-0">
            <div className="absolute inset-0 pointer-events-none grid grid-cols-10 grid-rows-8 opacity-20 z-0">
              {Array.from({ length: 80 }).map((_, i) => (
                <div key={i} className="border-[0.5px] border-primary border-dashed"></div>
              ))}
            </div>
            
            <div className="h-8 bg-secondary/30 flex items-center px-4 justify-between font-mono text-xs text-primary z-10 border-b border-border/30">
              <span>STATIC REPLAY MEMORY</span>
              <div className="flex gap-4">
                <span>{exp.frequency} Hz</span>
                <span>{exp.amplitude} Vpk</span>
                <span>{(exp.sampleRate || 0)/1000} kS/s</span>
              </div>
            </div>

            <div className="flex-1 relative z-10 p-4">
              {parsedData.plotData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={parsedData.plotData}>
                    <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} hide />
                    <YAxis domain={['auto', 'auto']} hide />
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
              ) : (
                <div className="w-full h-full flex items-center justify-center font-mono text-muted-foreground">
                  NO WAVEFORM DATA RETAINED
                </div>
              )}
            </div>
          </Card>

          {/* DSP Analysis Results */}
          <Card className="bg-card border-border crt-border shrink-0">
            <CardHeader className="pb-2 border-b border-border/50">
              <CardTitle className="text-sm font-mono text-primary flex items-center gap-2">
                <ActivitySquare className="w-4 h-4" /> RECOVERED DSP METRICS
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {parsedData.analysis ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-sm">
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">Frequency</span>
                    <span className="text-primary font-bold">{parsedData.analysis.frequency.toFixed(2)} Hz</span>
                  </div>
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">Period</span>
                    <span className="text-primary font-bold">{(parsedData.analysis.period * 1000).toFixed(2)} ms</span>
                  </div>
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">Vpp</span>
                    <span className="text-primary font-bold">{parsedData.analysis.peakToPeak.toFixed(2)} V</span>
                  </div>
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">Vrms</span>
                    <span className="text-primary font-bold">{parsedData.analysis.rmsVoltage.toFixed(2)} V</span>
                  </div>
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">THD</span>
                    <span className="text-primary font-bold">{parsedData.analysis.thd.toFixed(2)} %</span>
                  </div>
                  <div className="p-3 bg-background border border-border rounded flex flex-col">
                    <span className="text-xs text-muted-foreground mb-1">SNR</span>
                    <span className="text-primary font-bold">{parsedData.analysis.snr.toFixed(1)} dB</span>
                  </div>
                </div>
              ) : (
                <div className="text-center font-mono text-muted-foreground py-4">DSP record corrupted or missing.</div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* AI Results Side */}
        <div className="flex flex-col gap-6 shrink-0">
          
          <Card className="bg-card border-border crt-border shrink-0">
            <CardHeader className="pb-2 border-b border-border/50">
              <CardTitle className="text-sm font-mono text-chart-4 flex items-center gap-2">
                <BrainCircuit className="w-4 h-4" /> AI CLASSIFICATION
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4 font-mono text-sm">
              {parsedData.classification ? (
                <>
                  <div className="flex justify-between items-end border-b border-border pb-2">
                    <div>
                      <div className="text-xs text-muted-foreground">IDENTIFIED AS</div>
                      <div className="text-lg font-bold text-chart-4">{parsedData.classification.signalType.toUpperCase()}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">CONFIDENCE</div>
                      <div className="text-primary">{(parsedData.classification.confidence * 100).toFixed(1)}%</div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">EXPLANATION</div>
                    <p className="text-foreground leading-relaxed">{parsedData.classification.explanation}</p>
                  </div>
                  
                  {parsedData.classification.characteristics && parsedData.classification.characteristics.length > 0 && (
                    <div>
                      <div className="text-xs text-muted-foreground mb-2">KEY CHARACTERISTICS</div>
                      <ul className="list-disc list-inside pl-4 text-muted-foreground space-y-1 text-xs">
                        {parsedData.classification.characteristics.map((c: string, i: number) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-muted-foreground py-4 text-center">No AI classification ran for this capture.</div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-card border-border crt-border shrink-0">
            <CardHeader className="pb-2 border-b border-border/50">
              <CardTitle className="text-sm font-mono text-chart-5 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> FAULT DETECTION LOG
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 font-mono text-sm">
              {parsedData.faults ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">SYSTEM HEALTH</span>
                    <Badge variant="outline" className={`rounded-none font-bold ${
                      parsedData.faults.overallHealth === 'critical' ? 'border-destructive text-destructive bg-destructive/10' :
                      parsedData.faults.overallHealth === 'warning' ? 'border-chart-3 text-chart-3 bg-chart-3/10' :
                      'border-primary text-primary bg-primary/10'
                    }`}>
                      {parsedData.faults.overallHealth.toUpperCase()}
                    </Badge>
                  </div>
                  
                  {parsedData.faults.faults.length > 0 ? (
                    <div className="space-y-3">
                      {parsedData.faults.faults.map((f: any, i: number) => (
                        <div key={i} className="p-3 border border-destructive/30 bg-destructive/5 rounded">
                          <div className="font-bold text-destructive mb-1">{f.name}</div>
                          <div className="text-xs text-foreground mb-2">{f.cause}</div>
                          <div className="text-xs text-muted-foreground mt-2 pt-2 border-t border-destructive/20">
                            <span className="text-chart-3">FIX: </span>{f.recommendedFix}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-primary text-center py-4 border border-primary/20 bg-primary/5 rounded">
                      NO FAULTS DETECTED IN RECORD
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-muted-foreground py-4 text-center">No fault analysis ran for this capture.</div>
              )}
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}
