/**
 * Waveform Generator — mathematically accurate signal synthesis.
 * All signals are computed from first principles, no random fake data.
 */

export type SignalType = "sine" | "square" | "triangle" | "sawtooth" | "pwm" | "pulse" | "noise" | "ripple" | "dc";
export type FaultType = "none" | "clipping" | "ripple" | "aliasing" | "groundLoop" | "saturation" | "openCircuit";

export interface GenerateWaveformOptions {
  signalType: SignalType;
  frequency: number;         // Hz
  amplitude: number;         // Volts (peak)
  sampleRate: number;        // Samples/sec
  duration: number;          // Seconds
  dutyCycle?: number;        // 0-1 for square/PWM/pulse
  noiseLevel?: number;       // Additive noise amplitude
  dcOffset?: number;         // DC offset
  faultType?: FaultType;
  faultSeverity?: number;    // 0-1
}

export interface WaveformResult {
  samples: number[];
  timestamps: number[];
  sampleRate: number;
  duration: number;
  signalType: string;
  frequency: number;
  amplitude: number;
}

/** Gaussian noise using Box-Muller transform */
function gaussianNoise(amplitude: number): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return amplitude * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Generate a waveform sample at time t */
function generateSample(t: number, opts: GenerateWaveformOptions): number {
  const { signalType, frequency, amplitude, dutyCycle = 0.5 } = opts;
  const f = frequency;
  const A = amplitude;
  const phase = 2 * Math.PI * f * t;
  const dcOffset = opts.dcOffset ?? 0;

  let sample = 0;

  switch (signalType) {
    case "sine":
      sample = A * Math.sin(phase) + dcOffset;
      break;

    case "square": {
      const frac = (f * t) % 1;
      sample = A * (frac < dutyCycle ? 1 : -1) + dcOffset;
      break;
    }

    case "triangle": {
      const frac = (f * t) % 1;
      sample = A * (frac < 0.5 ? 4 * frac - 1 : 3 - 4 * frac) + dcOffset;
      break;
    }

    case "sawtooth": {
      const frac = (f * t) % 1;
      sample = A * (2 * frac - 1) + dcOffset;
      break;
    }

    case "pwm": {
      const frac = (f * t) % 1;
      sample = A * (frac < dutyCycle ? 1 : 0) + dcOffset;
      break;
    }

    case "pulse": {
      // Pulse: narrow single shot per cycle; dutyCycle controls pulse width (default 10%)
      const pulseWidth = dutyCycle > 0 ? dutyCycle : 0.1;
      const frac = (f * t) % 1;
      sample = A * (frac < pulseWidth ? 1 : 0) + dcOffset;
      break;
    }

    case "noise":
      sample = gaussianNoise(A) + dcOffset;
      break;

    case "ripple": {
      // DC supply with ripple at 2x line frequency (120Hz typical)
      const dcVoltage = A;
      const rippleAmp = A * 0.05; // 5% ripple
      const rippleFreq = 120;
      sample = dcVoltage + rippleAmp * Math.sin(2 * Math.PI * rippleFreq * t) + dcOffset;
      break;
    }

    case "dc":
      sample = A + dcOffset;
      break;

    default:
      sample = A * Math.sin(phase) + dcOffset;
  }

  return sample;
}

/** Inject a fault into the waveform */
function injectFault(samples: number[], opts: GenerateWaveformOptions): number[] {
  const { faultType = "none", faultSeverity = 0.5, amplitude } = opts;
  if (faultType === "none") return samples;

  return samples.map((s, i) => {
    switch (faultType) {
      case "clipping": {
        const clipLevel = amplitude * (1 - faultSeverity * 0.5);
        return Math.max(-clipLevel, Math.min(clipLevel, s));
      }

      case "ripple": {
        const rippleFreq = 100;
        const t = i / opts.sampleRate;
        return s + amplitude * faultSeverity * 0.15 * Math.sin(2 * Math.PI * rippleFreq * t);
      }

      case "aliasing": {
        // Simulate aliasing by adding a folded frequency component
        const t = i / opts.sampleRate;
        const aliasFreq = opts.sampleRate / 2 - opts.frequency * 0.3;
        return s + amplitude * faultSeverity * 0.3 * Math.sin(2 * Math.PI * aliasFreq * t);
      }

      case "groundLoop": {
        // 50/60 Hz ground loop hum
        const t = i / opts.sampleRate;
        return s + amplitude * faultSeverity * 0.2 * Math.sin(2 * Math.PI * 60 * t);
      }

      case "saturation": {
        // Soft saturation (tanh-based)
        const k = 1 + faultSeverity * 5;
        return amplitude * Math.tanh(k * s / amplitude) / Math.tanh(k);
      }

      case "openCircuit": {
        // Random dropouts
        if (Math.random() < faultSeverity * 0.1) return 0;
        return s;
      }

      default:
        return s;
    }
  });
}

/** Generate a complete waveform with all specified parameters */
export function generateWaveform(opts: GenerateWaveformOptions): WaveformResult {
  const { sampleRate, duration, frequency, amplitude } = opts;
  const numSamples = Math.floor(sampleRate * duration);

  const timestamps: number[] = [];
  const rawSamples: number[] = [];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    timestamps.push(t);
    rawSamples.push(generateSample(t, opts));
  }

  // Add noise if specified
  const noiseLevel = opts.noiseLevel ?? 0;
  const noisySamples = noiseLevel > 0
    ? rawSamples.map(s => s + gaussianNoise(noiseLevel))
    : rawSamples;

  // Inject fault
  const finalSamples = injectFault(noisySamples, opts);

  return {
    samples: finalSamples,
    timestamps,
    sampleRate,
    duration,
    signalType: opts.signalType,
    frequency,
    amplitude,
  };
}
