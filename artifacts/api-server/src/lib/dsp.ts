/**
 * Digital Signal Processing Library
 * All algorithms implemented from first principles — no fake data.
 */

/** Safe max — avoids spread-operator stack overflow on large arrays */
function arrayMax(arr: number[]): number {
  let m = -Infinity;
  for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
  return m;
}

/** Safe min — avoids spread-operator stack overflow on large arrays */
function arrayMin(arr: number[]): number {
  let m = Infinity;
  for (let i = 0; i < arr.length; i++) if (arr[i] < m) m = arr[i];
  return m;
}

export interface DspAnalysisResult {
  frequency: number;
  period: number;
  peakVoltage: number;
  peakToPeak: number;
  avgVoltage: number;
  rmsVoltage: number;
  dutyCycle: number;
  riseTime: number;
  fallTime: number;
  overshoot: number;
  undershoot: number;
  noiseLevel: number;
  thd: number;
  snr: number;
  bandwidth: number;
  signalEnergy: number;
  signalPower: number;
  fftFrequencies: number[];
  fftMagnitudes: number[];
}

/** Complex number type for FFT */
type Complex = { re: number; im: number };

/**
 * Cooley-Tukey Radix-2 DIT FFT
 * Pads to next power of 2 if necessary.
 */
export function fft(signal: number[]): Complex[] {
  const n = nextPowerOf2(signal.length);
  const x: Complex[] = Array.from({ length: n }, (_, i) => ({
    re: i < signal.length ? signal[i] : 0,
    im: 0,
  }));
  return fftRecursive(x);
}

function fftRecursive(x: Complex[]): Complex[] {
  const n = x.length;
  if (n <= 1) return x;

  const even = fftRecursive(x.filter((_, i) => i % 2 === 0));
  const odd = fftRecursive(x.filter((_, i) => i % 2 !== 0));

  const result: Complex[] = new Array(n);
  for (let k = 0; k < n / 2; k++) {
    const angle = (-2 * Math.PI * k) / n;
    const twiddle: Complex = { re: Math.cos(angle), im: Math.sin(angle) };
    const t: Complex = {
      re: twiddle.re * odd[k].re - twiddle.im * odd[k].im,
      im: twiddle.re * odd[k].im + twiddle.im * odd[k].re,
    };
    result[k] = { re: even[k].re + t.re, im: even[k].im + t.im };
    result[k + n / 2] = { re: even[k].re - t.re, im: even[k].im - t.im };
  }
  return result;
}

function nextPowerOf2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** Compute FFT magnitudes (one-sided spectrum) */
export function fftMagnitudes(signal: number[], sampleRate: number): { frequencies: number[]; magnitudes: number[] } {
  const N = signal.length;
  const spectrum = fft(signal);
  const halfN = Math.floor(spectrum.length / 2);

  const frequencies: number[] = [];
  const magnitudes: number[] = [];
  const fftLen = spectrum.length; // post-padding length (power of 2)

  for (let k = 0; k < halfN; k++) {
    frequencies.push((k * sampleRate) / fftLen);
    // Normalize by FFT length (not original N) to get correct amplitude
    const mag = Math.sqrt(spectrum[k].re ** 2 + spectrum[k].im ** 2) / fftLen;
    magnitudes.push(k === 0 ? mag : mag * 2); // double for one-sided
  }

  return { frequencies, magnitudes };
}

/** Calculate RMS voltage */
export function calculateRMS(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sumSq = samples.reduce((acc, s) => acc + s * s, 0);
  return Math.sqrt(sumSq / samples.length);
}

/** Calculate mean (average) */
export function calculateMean(samples: number[]): number {
  if (samples.length === 0) return 0;
  return samples.reduce((a, b) => a + b, 0) / samples.length;
}

/** Calculate fundamental frequency via FFT peak detection */
export function calculateFrequency(samples: number[], sampleRate: number): number {
  const { frequencies, magnitudes } = fftMagnitudes(samples, sampleRate);
  // Skip DC component (index 0), find highest magnitude
  let maxMag = 0;
  let fundamentalFreq = 0;
  // Only look up to Nyquist (already done in fftMagnitudes)
  for (let i = 1; i < magnitudes.length; i++) {
    if (magnitudes[i] > maxMag) {
      maxMag = magnitudes[i];
      fundamentalFreq = frequencies[i];
    }
  }
  return fundamentalFreq;
}

/** Calculate duty cycle for pulsed signals */
export function calculateDutyCycle(samples: number[], sampleRate: number): number {
  if (samples.length === 0) return 0;
  const max = arrayMax(samples);
  const min = arrayMin(samples);
  const threshold = (max + min) / 2;
  const highSamples = samples.filter(s => s > threshold).length;
  return highSamples / samples.length;
}

/** Calculate rise time (10% to 90% of amplitude) in seconds */
export function calculateRiseTime(samples: number[], sampleRate: number): number {
  const max = arrayMax(samples);
  const min = arrayMin(samples);
  const range = max - min;
  if (range === 0) return 0;

  const low = min + range * 0.1;
  const high = min + range * 0.9;

  // Find first rising edge
  for (let i = 1; i < samples.length - 1; i++) {
    if (samples[i - 1] <= low && samples[i] > low) {
      // Found 10% crossing, now find 90%
      for (let j = i; j < samples.length; j++) {
        if (samples[j] >= high) {
          return (j - i) / sampleRate;
        }
      }
    }
  }
  return 0;
}

/** Calculate fall time (90% to 10% of amplitude) in seconds */
export function calculateFallTime(samples: number[], sampleRate: number): number {
  const max = arrayMax(samples);
  const min = arrayMin(samples);
  const range = max - min;
  if (range === 0) return 0;

  const low = min + range * 0.1;
  const high = min + range * 0.9;

  // Find first falling edge
  for (let i = 1; i < samples.length - 1; i++) {
    if (samples[i - 1] >= high && samples[i] < high) {
      for (let j = i; j < samples.length; j++) {
        if (samples[j] <= low) {
          return (j - i) / sampleRate;
        }
      }
    }
  }
  return 0;
}

/** Calculate overshoot percentage above expected high */
export function calculateOvershoot(samples: number[]): number {
  const max = arrayMax(samples);
  const mean = calculateMean(samples);
  const absMax = Math.abs(mean) > 0.001 ? mean : 1;
  // For overshoot: compare peak to steady-state high
  const positiveValues = samples.filter(s => s > 0);
  if (positiveValues.length === 0) return 0;
  const steadyHigh = positiveValues.reduce((a, b) => a + b, 0) / positiveValues.length;
  if (steadyHigh <= 0) return 0;
  return Math.max(0, ((max - steadyHigh) / steadyHigh) * 100);
}

/** Calculate undershoot percentage below expected low */
export function calculateUndershoot(samples: number[]): number {
  const min = arrayMin(samples);
  const negativeValues = samples.filter(s => s < 0);
  if (negativeValues.length === 0) return 0;
  const steadyLow = negativeValues.reduce((a, b) => a + b, 0) / negativeValues.length;
  if (steadyLow >= 0) return 0;
  return Math.max(0, ((steadyLow - min) / Math.abs(steadyLow)) * 100);
}

/**
 * Total Harmonic Distortion (THD) as a percentage.
 * THD = sqrt(V2² + V3² + ...) / V1 * 100%
 */
export function calculateTHD(samples: number[], sampleRate: number): number {
  const { magnitudes } = fftMagnitudes(samples, sampleRate);
  if (magnitudes.length < 2) return 0;

  // Find fundamental (highest magnitude, skipping DC)
  let fundIdx = 1;
  for (let i = 2; i < magnitudes.length; i++) {
    if (magnitudes[i] > magnitudes[fundIdx]) fundIdx = i;
  }

  const v1 = magnitudes[fundIdx];
  if (v1 < 1e-10) return 0;

  // Sum harmonics (2nd through 5th)
  let harmonicSumSq = 0;
  for (let h = 2; h <= 5; h++) {
    const harmonicIdx = fundIdx * h;
    if (harmonicIdx < magnitudes.length) {
      harmonicSumSq += magnitudes[harmonicIdx] ** 2;
    }
  }

  return (Math.sqrt(harmonicSumSq) / v1) * 100;
}

/**
 * Signal-to-Noise Ratio in dB.
 * Uses the ratio of signal power to noise floor power.
 */
export function calculateSNR(samples: number[], sampleRate: number): number {
  const { magnitudes } = fftMagnitudes(samples, sampleRate);
  if (magnitudes.length < 2) return 0;

  // Signal power: top 10% of magnitudes squared
  const sorted = [...magnitudes].sort((a, b) => b - a);
  const signalCount = Math.max(1, Math.floor(magnitudes.length * 0.1));
  const signalPwr = sorted.slice(0, signalCount).reduce((acc, m) => acc + m ** 2, 0) / signalCount;

  // Noise power: bottom 50% of magnitudes squared
  const noiseCount = Math.floor(magnitudes.length * 0.5);
  const noisePwr = sorted.slice(-noiseCount).reduce((acc, m) => acc + m ** 2, 0) / noiseCount;

  if (noisePwr < 1e-20) return 100; // Very low noise
  return 10 * Math.log10(signalPwr / noisePwr);
}

/** Estimate noise level as std dev of signal after removing trend */
export function calculateNoiseLevel(samples: number[]): number {
  if (samples.length < 2) return 0;
  const mean = calculateMean(samples);
  const variance = samples.reduce((acc, s) => acc + (s - mean) ** 2, 0) / samples.length;
  // Rough noise estimate: std dev of differences between adjacent samples
  const diffs = samples.slice(1).map((s, i) => s - samples[i]);
  const diffVariance = diffs.reduce((acc, d) => acc + d ** 2, 0) / diffs.length;
  return Math.sqrt(diffVariance / 2); // RMS noise estimate
}

/** Bandwidth: frequency at which spectrum falls to 1/sqrt(2) of peak (-3dB) */
export function calculateBandwidth(samples: number[], sampleRate: number): number {
  const { frequencies, magnitudes } = fftMagnitudes(samples, sampleRate);
  if (magnitudes.length === 0) return 0;

  const peakMag = arrayMax(magnitudes);
  const threshold = peakMag / Math.sqrt(2);

  // Find highest frequency where magnitude is still above -3dB threshold
  let bwFreq = 0;
  for (let i = 0; i < magnitudes.length; i++) {
    if (magnitudes[i] >= threshold) bwFreq = frequencies[i];
  }
  return bwFreq;
}

/** Signal energy = sum of squares * dt */
export function calculateSignalEnergy(samples: number[], sampleRate: number): number {
  const dt = 1 / sampleRate;
  return samples.reduce((acc, s) => acc + s ** 2, 0) * dt;
}

/** Signal power = energy / duration */
export function calculateSignalPower(samples: number[], sampleRate: number): number {
  const energy = calculateSignalEnergy(samples, sampleRate);
  return energy / (samples.length / sampleRate);
}

/** Full DSP analysis — runs all algorithms on the provided samples */
export function analyzeWaveform(samples: number[], sampleRate: number): DspAnalysisResult {
  const { frequencies, magnitudes } = fftMagnitudes(samples, sampleRate);

  const peakVoltage = arrayMax(samples.map(Math.abs));
  const max = arrayMax(samples);
  const min = arrayMin(samples);

  const frequency = calculateFrequency(samples, sampleRate);
  const period = frequency > 0 ? 1 / frequency : 0;

  // Limit FFT output to reasonable size (max 512 points for response)
  const maxFFTPoints = 512;
  const step = Math.max(1, Math.floor(frequencies.length / maxFFTPoints));
  const fftFreqs = frequencies.filter((_, i) => i % step === 0);
  const fftMags = magnitudes.filter((_, i) => i % step === 0);

  return {
    frequency,
    period,
    peakVoltage,
    peakToPeak: max - min,
    avgVoltage: calculateMean(samples),
    rmsVoltage: calculateRMS(samples),
    dutyCycle: calculateDutyCycle(samples, sampleRate),
    riseTime: calculateRiseTime(samples, sampleRate),
    fallTime: calculateFallTime(samples, sampleRate),
    overshoot: calculateOvershoot(samples),
    undershoot: calculateUndershoot(samples),
    noiseLevel: calculateNoiseLevel(samples),
    thd: calculateTHD(samples, sampleRate),
    snr: calculateSNR(samples, sampleRate),
    bandwidth: calculateBandwidth(samples, sampleRate),
    signalEnergy: calculateSignalEnergy(samples, sampleRate),
    signalPower: calculateSignalPower(samples, sampleRate),
    fftFrequencies: fftFreqs,
    fftMagnitudes: fftMags,
  };
}
