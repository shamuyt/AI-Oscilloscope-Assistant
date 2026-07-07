/**
 * AI Analysis Module — OpenAI-powered waveform classification and fault detection.
 * Uses OPENAI_API_KEY from environment.
 */
import OpenAI from "openai";
import type { DspAnalysisResult } from "./dsp.js";
import { logger } from "./logger.js";

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY environment variable is not set");
  }
  return new OpenAI({ apiKey });
}

export interface WaveformClassification {
  signalType: string;
  confidence: number;
  explanation: string;
  characteristics: string[];
  alternativeTypes: Array<{ signalType: string; confidence: number }>;
}

export interface DetectedFault {
  name: string;
  confidence: number;
  cause: string;
  evidence: string;
  recommendedFix: string;
  difficultyLevel: "easy" | "medium" | "hard";
  severity: "low" | "medium" | "high" | "critical";
}

export interface FaultDetectionResult {
  faults: DetectedFault[];
  overallHealth: "good" | "warning" | "critical";
  summary: string;
}

/** Format DSP results into a concise description for the AI */
function formatDspForAI(analysis: DspAnalysisResult): string {
  return `
DSP Measurements:
- Frequency: ${analysis.frequency.toFixed(2)} Hz
- Period: ${(analysis.period * 1000).toFixed(3)} ms
- Peak Voltage: ${analysis.peakVoltage.toFixed(4)} V
- Peak-to-Peak: ${analysis.peakToPeak.toFixed(4)} V
- RMS Voltage: ${analysis.rmsVoltage.toFixed(4)} V
- Average Voltage: ${analysis.avgVoltage.toFixed(4)} V
- Duty Cycle: ${(analysis.dutyCycle * 100).toFixed(1)}%
- Rise Time: ${(analysis.riseTime * 1e6).toFixed(2)} µs
- Fall Time: ${(analysis.fallTime * 1e6).toFixed(2)} µs
- Overshoot: ${analysis.overshoot.toFixed(2)}%
- Undershoot: ${analysis.undershoot.toFixed(2)}%
- Noise Level (RMS): ${analysis.noiseLevel.toFixed(5)} V
- THD: ${analysis.thd.toFixed(2)}%
- SNR: ${analysis.snr.toFixed(2)} dB
- Bandwidth: ${analysis.bandwidth.toFixed(2)} Hz
- Signal Energy: ${analysis.signalEnergy.toExponential(3)} J
- Signal Power: ${analysis.signalPower.toExponential(3)} W
`.trim();
}

/**
 * AI waveform classification using DSP features.
 * Rule-based first, then AI for explanation.
 */
export async function classifyWaveform(
  samples: number[],
  sampleRate: number,
  analysis: DspAnalysisResult
): Promise<WaveformClassification> {
  // Rule-based pre-classification for confidence seeding
  const ruleClassification = ruleBasedClassify(samples, analysis);

  const openai = getOpenAIClient();

  const prompt = `You are an expert electronics engineer analyzing oscilloscope waveform data.

${formatDspForAI(analysis)}

Crest Factor (Peak/RMS): ${(analysis.peakVoltage / (analysis.rmsVoltage || 0.001)).toFixed(3)}
Ratio Peak-to-Peak to RMS: ${(analysis.peakToPeak / (analysis.rmsVoltage || 0.001)).toFixed(3)}

Pre-analysis suggests: ${ruleClassification.signalType} (rule-based)

Classify this waveform. Choose from: sine, square, triangle, sawtooth, pwm, pulse, dc, noise, ripple, mixed.

Respond in JSON with this exact structure:
{
  "signalType": "string",
  "confidence": 0.95,
  "explanation": "2-3 sentence explanation of why this is the chosen type based on the measurements",
  "characteristics": ["key feature 1", "key feature 2", "key feature 3"],
  "alternativeTypes": [
    {"signalType": "string", "confidence": 0.1},
    {"signalType": "string", "confidence": 0.05}
  ]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");

    const parsed = JSON.parse(content) as WaveformClassification;
    return parsed;
  } catch (err) {
    logger.error({ err }, "AI classification failed, using rule-based fallback");
    return ruleClassification;
  }
}

/** Fast rule-based classification without AI (used as fallback) */
function ruleBasedClassify(samples: number[], analysis: DspAnalysisResult): WaveformClassification {
  const { peakVoltage, rmsVoltage, thd, dutyCycle, peakToPeak, avgVoltage, frequency } = analysis;
  const crestFactor = rmsVoltage > 0 ? peakVoltage / rmsVoltage : 0;

  // DC: near-zero frequency, peakToPeak very small relative to mean
  if (peakToPeak < Math.abs(avgVoltage) * 0.05 || frequency < 1) {
    return {
      signalType: "dc",
      confidence: 0.9,
      explanation: "The signal shows near-constant voltage with minimal variation, characteristic of a DC supply.",
      characteristics: ["Near-zero frequency", "Low peak-to-peak variation", "High DC component"],
      alternativeTypes: [{ signalType: "noise", confidence: 0.1 }],
    };
  }

  // Sine: crest factor ≈ sqrt(2) ≈ 1.414, low THD
  if (Math.abs(crestFactor - Math.SQRT2) < 0.15 && thd < 5) {
    return {
      signalType: "sine",
      confidence: 0.92,
      explanation: "Crest factor near √2 (1.414) and low THD confirm a sinusoidal waveform.",
      characteristics: [`Crest factor ${crestFactor.toFixed(3)} ≈ √2`, `THD ${thd.toFixed(1)}% (low)`, "Smooth continuous waveform"],
      alternativeTypes: [{ signalType: "triangle", confidence: 0.05 }],
    };
  }

  // Square: crest factor ≈ 1, high THD (harmonics), duty cycle ≈ 50%
  if (crestFactor < 1.15 && thd > 30 && Math.abs(dutyCycle - 0.5) < 0.1) {
    return {
      signalType: "square",
      confidence: 0.9,
      explanation: "Crest factor near 1.0 and high THD (rich odd harmonics) with 50% duty cycle indicate a square wave.",
      characteristics: [`Crest factor ${crestFactor.toFixed(3)} ≈ 1`, `THD ${thd.toFixed(1)}% (high)`, "50% duty cycle"],
      alternativeTypes: [{ signalType: "pwm", confidence: 0.08 }],
    };
  }

  // PWM: like square but duty cycle far from 50%
  if (crestFactor < 1.5 && thd > 20 && (dutyCycle < 0.4 || dutyCycle > 0.6)) {
    return {
      signalType: "pwm",
      confidence: 0.85,
      explanation: `Pulse-width modulated signal with ${(dutyCycle * 100).toFixed(0)}% duty cycle, confirmed by crest factor and harmonic content.`,
      characteristics: [`Duty cycle ${(dutyCycle * 100).toFixed(0)}%`, "Variable-width pulses", `THD ${thd.toFixed(1)}%`],
      alternativeTypes: [{ signalType: "square", confidence: 0.1 }],
    };
  }

  // Triangle: crest factor ≈ sqrt(3) ≈ 1.732
  if (Math.abs(crestFactor - Math.sqrt(3)) < 0.2) {
    return {
      signalType: "triangle",
      confidence: 0.85,
      explanation: "Crest factor near √3 (1.732) is characteristic of a triangular waveform with linear rise/fall slopes.",
      characteristics: [`Crest factor ${crestFactor.toFixed(3)} ≈ √3`, "Linear slopes", "Equal rise and fall times"],
      alternativeTypes: [{ signalType: "sawtooth", confidence: 0.1 }],
    };
  }

  // Sawtooth: asymmetric rise/fall times
  if (analysis.riseTime > 0 && analysis.fallTime > 0 && analysis.riseTime / analysis.fallTime > 5) {
    return {
      signalType: "sawtooth",
      confidence: 0.8,
      explanation: "Highly asymmetric rise/fall times with slow ramp and fast retrace confirm a sawtooth waveform.",
      characteristics: ["Slow linear ramp", "Fast retrace", `Rise/fall ratio ${(analysis.riseTime / analysis.fallTime).toFixed(1)}`],
      alternativeTypes: [{ signalType: "triangle", confidence: 0.15 }],
    };
  }

  // Noise: no clear frequency, high RMS relative to peak  
  if (thd > 80 || frequency < 5) {
    return {
      signalType: "noise",
      confidence: 0.75,
      explanation: "No dominant frequency component detected; the signal exhibits noise-like characteristics.",
      characteristics: ["No dominant frequency", "Flat frequency spectrum", "Random amplitude distribution"],
      alternativeTypes: [{ signalType: "mixed", confidence: 0.2 }],
    };
  }

  return {
    signalType: "sine",
    confidence: 0.6,
    explanation: "Default classification based on available measurements. AI analysis recommended for better accuracy.",
    characteristics: ["Periodic", "AC-coupled"],
    alternativeTypes: [{ signalType: "mixed", confidence: 0.3 }],
  };
}

/**
 * AI fault detection using DSP analysis + rule-based heuristics.
 */
export async function detectFaults(
  samples: number[],
  sampleRate: number,
  analysis: DspAnalysisResult
): Promise<FaultDetectionResult> {
  // Always run rule-based detection first
  const ruleFaults = ruleBasedFaultDetection(samples, analysis);

  const openai = getOpenAIClient();

  const prompt = `You are an expert oscilloscope engineer performing fault analysis.

${formatDspForAI(analysis)}

Rule-based detection found these potential issues:
${ruleFaults.map(f => `- ${f.name}: ${f.evidence}`).join("\n") || "None detected"}

Analyze this waveform for faults. Check for: clipping, ripple, noise, aliasing, ground loop, oscillation, wrong gain, wrong frequency, signal saturation, broken sensor, open circuit, short circuit, power supply ripple, feedback oscillation, component failure, loose connection.

Respond in JSON:
{
  "faults": [
    {
      "name": "fault name",
      "confidence": 0.9,
      "cause": "technical cause explanation",
      "evidence": "what in the measurements indicates this",
      "recommendedFix": "specific fix instructions",
      "difficultyLevel": "easy|medium|hard",
      "severity": "low|medium|high|critical"
    }
  ],
  "overallHealth": "good|warning|critical",
  "summary": "one sentence overall assessment"
}

Only include faults with confidence > 0.4. If no faults found, return empty faults array and "good" health.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_tokens: 1000,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");

    const parsed = JSON.parse(content) as FaultDetectionResult;
    return parsed;
  } catch (err) {
    logger.error({ err }, "AI fault detection failed, using rule-based fallback");
    const health: "good" | "warning" | "critical" =
      ruleFaults.some(f => f.severity === "critical") ? "critical" :
      ruleFaults.length > 0 ? "warning" : "good";
    return {
      faults: ruleFaults,
      overallHealth: health,
      summary: ruleFaults.length === 0
        ? "Signal appears healthy with no significant faults detected."
        : `${ruleFaults.length} fault(s) detected. Review recommendations.`,
    };
  }
}

/** Rule-based fault detection */
function ruleBasedFaultDetection(samples: number[], analysis: DspAnalysisResult): DetectedFault[] {
  const faults: DetectedFault[] = [];

  // Clipping: compare peak to expected for crest factor
  const crestFactor = analysis.rmsVoltage > 0 ? analysis.peakVoltage / analysis.rmsVoltage : 0;
  if (crestFactor < 1.1 && analysis.thd > 15) {
    faults.push({
      name: "Signal Clipping",
      confidence: 0.85,
      cause: "Amplifier gain is too high or input signal exceeds ADC range",
      evidence: `Crest factor ${crestFactor.toFixed(2)} is too low (normal sine: 1.414), THD ${analysis.thd.toFixed(1)}% is elevated`,
      recommendedFix: "Reduce amplifier gain by 20-40% or add input attenuator. Check power supply rails.",
      difficultyLevel: "easy",
      severity: "high",
    });
  }

  // Excessive noise
  if (analysis.noiseLevel > analysis.peakVoltage * 0.1) {
    faults.push({
      name: "Excessive Noise",
      confidence: 0.8,
      cause: "Poor shielding, ground loops, or noisy power supply",
      evidence: `Noise level ${(analysis.noiseLevel * 1000).toFixed(2)} mV is ${(analysis.noiseLevel / analysis.peakVoltage * 100).toFixed(1)}% of peak signal`,
      recommendedFix: "Check ground connections, add bypass capacitors (100nF ceramic + 10µF electrolytic), use shielded cables.",
      difficultyLevel: "medium",
      severity: "medium",
    });
  }

  // Poor SNR
  if (analysis.snr < 20) {
    faults.push({
      name: "Low SNR (Signal-to-Noise Ratio)",
      confidence: 0.9,
      cause: "Insufficient signal strength relative to background noise",
      evidence: `SNR = ${analysis.snr.toFixed(1)} dB (should be >40 dB for clean signal)`,
      recommendedFix: "Increase signal amplitude, improve shielding, use differential measurement, or add amplification stage.",
      difficultyLevel: "medium",
      severity: analysis.snr < 10 ? "critical" : "high",
    });
  }

  // High THD
  if (analysis.thd > 10 && crestFactor > 1.2) {
    faults.push({
      name: "High Harmonic Distortion",
      confidence: 0.75,
      cause: "Non-linear component (diode, transistor operating in wrong region) or power supply harmonics",
      evidence: `THD = ${analysis.thd.toFixed(1)}% (should be <1% for clean sine)`,
      recommendedFix: "Check operating point of active components, verify power supply ripple, inspect for non-linear loads.",
      difficultyLevel: "hard",
      severity: "medium",
    });
  }

  // Significant DC offset on AC signal
  if (Math.abs(analysis.avgVoltage) > analysis.peakVoltage * 0.3 && analysis.frequency > 1) {
    faults.push({
      name: "DC Offset",
      confidence: 0.8,
      cause: "Capacitor leakage, transistor bias error, or measurement probe issue",
      evidence: `DC offset ${analysis.avgVoltage.toFixed(3)} V is ${(Math.abs(analysis.avgVoltage) / analysis.peakVoltage * 100).toFixed(0)}% of peak on AC signal`,
      recommendedFix: "Add DC blocking capacitor (10µF), check bias resistor network, or use AC coupling on oscilloscope.",
      difficultyLevel: "easy",
      severity: "low",
    });
  }

  return faults;
}

/**
 * Stream a response from the AI Lab Assistant.
 * Returns an async generator that yields content chunks.
 */
export async function* streamChatResponse(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>,
  waveformContext?: string | null
): AsyncGenerator<string> {
  const openai = getOpenAIClient();

  const systemMessage = `You are an expert AI Lab Assistant for an oscilloscope and electronics laboratory. 
You help ECE students understand waveforms, signal processing, electronic circuits, and measurement theory.

You have deep expertise in:
- Digital Signal Processing (FFT, filters, Fourier analysis)
- Oscilloscope operation and measurements
- Electronic circuits (amplifiers, filters, power supplies)
- Signal types (sine, square, triangle, PWM, etc.)
- Fault diagnosis and troubleshooting

When answering:
- Be precise and technical but accessible
- Use equations when relevant (Vrms = Vpeak/√2, etc.)
- Reference specific measured values when context is provided
- Suggest practical troubleshooting steps
- Explain the physics/engineering behind phenomena

${waveformContext ? `\nCurrent waveform context (from oscilloscope):\n${waveformContext}` : ""}`;

  const allMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: systemMessage },
    ...messages,
  ];

  const stream = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: allMessages,
    max_tokens: 1024,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      yield content;
    }
  }
}
