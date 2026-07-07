import { Router, type IRouter } from "express";
import { analyzeWaveform } from "../../lib/dsp.js";
import { generateWaveform, type SignalType, type FaultType } from "../../lib/waveformGenerator.js";
import { classifyWaveform, detectFaults } from "../../lib/aiAnalysis.js";
import {
  SimulateWaveformBody,
  AnalyzeWaveformBody,
  ClassifyWaveformBody,
  DetectFaultsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/waveform/simulate", async (req, res): Promise<void> => {
  const parsed = SimulateWaveformBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;
  const result = generateWaveform({
    signalType: d.signalType as SignalType,
    frequency: d.frequency,
    amplitude: d.amplitude,
    sampleRate: d.sampleRate,
    duration: d.duration,
    dutyCycle: d.dutyCycle ?? 0.5,
    noiseLevel: d.noiseLevel ?? 0,
    dcOffset: d.dcOffset ?? 0,
    faultType: (d.faultType ?? "none") as FaultType,
    faultSeverity: d.faultSeverity ?? 0,
  });

  res.json(result);
});

router.post("/waveform/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeWaveformBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const result = analyzeWaveform(parsed.data.samples, parsed.data.sampleRate);
  res.json(result);
});

router.post("/waveform/classify", async (req, res): Promise<void> => {
  const parsed = ClassifyWaveformBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const result = await classifyWaveform(
    parsed.data.samples,
    parsed.data.sampleRate,
    parsed.data.analysisResult as Parameters<typeof classifyWaveform>[2]
  );
  res.json(result);
});

router.post("/waveform/detect-faults", async (req, res): Promise<void> => {
  const parsed = DetectFaultsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const result = await detectFaults(
    parsed.data.samples,
    parsed.data.sampleRate,
    parsed.data.analysisResult as Parameters<typeof detectFaults>[2]
  );
  res.json(result);
});

export default router;
