/**
 * Report Generator — creates HTML-based lab reports encoded as base64.
 * Generates a professional lab report renderable in any browser.
 */

export interface ReportData {
  studentName: string;
  experimentName: string;
  collegeName?: string;
  date: string;
  analysisJson?: string;
  classificationJson?: string;
  faultsJson?: string;
  samplesJson?: string;
  aiExplanation?: string;
}

function formatValue(val: number | undefined, unit: string, decimals = 3): string {
  if (val === undefined || val === null || isNaN(val)) return "N/A";
  return `${val.toFixed(decimals)} ${unit}`;
}

export function generateReportHTML(data: ReportData): string {
  const analysis = data.analysisJson ? JSON.parse(data.analysisJson) : null;
  const classification = data.classificationJson ? JSON.parse(data.classificationJson) : null;
  const faultResult = data.faultsJson ? JSON.parse(data.faultsJson) : null;

  const faults: Array<{name: string; confidence: number; cause: string; recommendedFix: string; severity: string}> =
    faultResult?.faults ?? [];
  const overallHealth: string = faultResult?.overallHealth ?? "N/A";
  const healthColor = overallHealth === "good" ? "#22c55e" : overallHealth === "warning" ? "#f59e0b" : "#ef4444";

  const measurementRows = analysis ? [
    ["Frequency", formatValue(analysis.frequency, "Hz", 2)],
    ["Period", formatValue(analysis.period * 1000, "ms", 4)],
    ["Peak Voltage", formatValue(analysis.peakVoltage, "V", 4)],
    ["Peak-to-Peak", formatValue(analysis.peakToPeak, "V", 4)],
    ["RMS Voltage", formatValue(analysis.rmsVoltage, "V", 4)],
    ["Average Voltage", formatValue(analysis.avgVoltage, "V", 4)],
    ["Duty Cycle", formatValue(analysis.dutyCycle * 100, "%", 1)],
    ["Rise Time", formatValue(analysis.riseTime * 1e6, "µs", 2)],
    ["Fall Time", formatValue(analysis.fallTime * 1e6, "µs", 2)],
    ["Overshoot", formatValue(analysis.overshoot, "%", 2)],
    ["Undershoot", formatValue(analysis.undershoot, "%", 2)],
    ["Noise Level (RMS)", formatValue(analysis.noiseLevel * 1000, "mV", 3)],
    ["THD", formatValue(analysis.thd, "%", 2)],
    ["SNR", formatValue(analysis.snr, "dB", 1)],
    ["Bandwidth", formatValue(analysis.bandwidth, "Hz", 1)],
    ["Signal Energy", analysis.signalEnergy !== undefined ? `${analysis.signalEnergy.toExponential(3)} J` : "N/A"],
    ["Signal Power", analysis.signalPower !== undefined ? `${analysis.signalPower.toExponential(3)} W` : "N/A"],
  ] : [];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Oscilloscope Lab Report — ${data.experimentName}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #1a1a2e; line-height: 1.5; }
  .page { max-width: 210mm; margin: 0 auto; padding: 20mm; }
  .header { border-bottom: 3px solid #1a1a2e; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
  .header-left h1 { font-size: 22px; font-weight: 700; color: #1a1a2e; }
  .header-left h2 { font-size: 14px; font-weight: 400; color: #555; margin-top: 4px; }
  .badge { background: #1a1a2e; color: #00ff88; padding: 6px 14px; border-radius: 4px; font-size: 11px; font-family: monospace; font-weight: bold; letter-spacing: 1px; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 24px; background: #f8f9fa; border: 1px solid #e0e0e0; border-radius: 6px; padding: 16px; }
  .info-item label { font-size: 11px; text-transform: uppercase; color: #888; letter-spacing: 0.5px; display: block; }
  .info-item span { font-size: 14px; font-weight: 600; color: #1a1a2e; }
  .section { margin-bottom: 28px; }
  .section-title { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #1a1a2e; border-bottom: 2px solid #1a1a2e; padding-bottom: 6px; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { background: #1a1a2e; color: #fff; text-align: left; padding: 8px 12px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
  td { padding: 7px 12px; border-bottom: 1px solid #e8e8e8; }
  tr:nth-child(even) td { background: #f8f9fa; }
  .health-badge { display: inline-block; padding: 3px 10px; border-radius: 12px; font-weight: 700; font-size: 12px; background: ${healthColor}; color: white; text-transform: uppercase; }
  .fault-card { border: 1px solid #e0e0e0; border-radius: 6px; padding: 12px; margin-bottom: 10px; }
  .fault-name { font-weight: 700; font-size: 14px; color: #d32f2f; }
  .fault-meta { display: flex; gap: 12px; margin: 6px 0; font-size: 12px; color: #666; }
  .fault-section { font-size: 12px; margin-top: 6px; }
  .fault-section strong { color: #1a1a2e; }
  .class-card { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 6px; padding: 14px; }
  .class-type { font-size: 24px; font-weight: 800; color: #0369a1; text-transform: uppercase; letter-spacing: 2px; }
  .class-conf { font-size: 14px; color: #0369a1; margin-top: 2px; }
  .class-chars { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .char-tag { background: #0369a1; color: #fff; font-size: 11px; padding: 3px 8px; border-radius: 10px; }
  .ai-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 6px; padding: 14px; font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
  .footer { margin-top: 40px; border-top: 1px solid #e0e0e0; padding-top: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
  .sig-line { border-top: 1px solid #1a1a2e; padding-top: 6px; margin-top: 40px; font-size: 12px; color: #666; }
  .generated { text-align: center; font-size: 11px; color: #aaa; margin-top: 16px; }
  @media print { .page { padding: 10mm; } }
</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="header-left">
      <h1>AI Oscilloscope Lab Report</h1>
      <h2>${data.collegeName ?? "Electronics Engineering Laboratory"}</h2>
    </div>
    <div class="badge">ECE PROJECT</div>
  </div>

  <div class="info-grid">
    <div class="info-item"><label>Experiment</label><span>${data.experimentName}</span></div>
    <div class="info-item"><label>Student Name</label><span>${data.studentName}</span></div>
    <div class="info-item"><label>Date</label><span>${data.date}</span></div>
    <div class="info-item"><label>Signal Health</label><span><span class="health-badge">${overallHealth}</span></span></div>
  </div>

  ${classification ? `
  <div class="section">
    <div class="section-title">Signal Classification</div>
    <div class="class-card">
      <div class="class-type">${classification.signalType ?? "Unknown"}</div>
      <div class="class-conf">Confidence: ${((classification.confidence ?? 0) * 100).toFixed(0)}%</div>
      <p style="margin-top:8px;font-size:13px;">${classification.explanation ?? ""}</p>
      <div class="class-chars">
        ${(classification.characteristics ?? []).map((c: string) => `<span class="char-tag">${c}</span>`).join("")}
      </div>
    </div>
  </div>` : ""}

  ${analysis ? `
  <div class="section">
    <div class="section-title">DSP Measurements</div>
    <table>
      <tr><th>Parameter</th><th>Value</th></tr>
      ${measurementRows.map(([k, v]) => `<tr><td><strong>${k}</strong></td><td style="font-family:monospace;">${v}</td></tr>`).join("")}
    </table>
  </div>` : ""}

  ${faults.length > 0 ? `
  <div class="section">
    <div class="section-title">Fault Analysis (${faults.length} fault${faults.length !== 1 ? "s" : ""} detected)</div>
    ${faults.map(f => `
    <div class="fault-card">
      <div class="fault-name">${f.name}</div>
      <div class="fault-meta">
        <span>Confidence: ${((f.confidence ?? 0) * 100).toFixed(0)}%</span>
        <span>Severity: ${f.severity?.toUpperCase() ?? "UNKNOWN"}</span>
      </div>
      <div class="fault-section"><strong>Cause:</strong> ${f.cause}</div>
      <div class="fault-section"><strong>Recommended Fix:</strong> ${f.recommendedFix}</div>
    </div>`).join("")}
  </div>` : `
  <div class="section">
    <div class="section-title">Fault Analysis</div>
    <p style="color:#22c55e;font-weight:600;">No faults detected — signal appears healthy.</p>
  </div>`}

  ${data.aiExplanation ? `
  <div class="section">
    <div class="section-title">AI Analysis Summary</div>
    <div class="ai-box">${data.aiExplanation}</div>
  </div>` : ""}

  <div class="footer">
    <div>
      <div class="sig-line">Student Signature</div>
    </div>
    <div>
      <div class="sig-line">Examiner / Professor Signature</div>
    </div>
  </div>

  <p class="generated">Generated by AI Oscilloscope Assistant &nbsp;|&nbsp; ${data.date}</p>
</div>
</body>
</html>`;

  return html;
}

export function encodeReportToBase64(html: string): string {
  return Buffer.from(html, "utf-8").toString("base64");
}
