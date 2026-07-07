import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, reportsTable } from "@workspace/db";
import {
  GenerateReportBody,
  GetReportParams,
} from "@workspace/api-zod";
import { generateReportHTML, encodeReportToBase64 } from "../../lib/reportGenerator.js";

const router: IRouter = Router();

router.get("/reports", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: reportsTable.id,
      experimentId: reportsTable.experimentId,
      studentName: reportsTable.studentName,
      experimentName: reportsTable.experimentName,
      collegeName: reportsTable.collegeName,
      status: reportsTable.status,
      createdAt: reportsTable.createdAt,
    })
    .from(reportsTable)
    .orderBy(reportsTable.createdAt);

  // Don't send pdfBase64 in list — too large
  res.json(rows.map(r => ({ ...r, pdfBase64: null })));
});

router.post("/reports", async (req, res): Promise<void> => {
  const parsed = GenerateReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;
  const date = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const html = generateReportHTML({
    studentName: d.studentName,
    experimentName: d.experimentName,
    collegeName: d.collegeName ?? undefined,
    date,
    analysisJson: d.analysisJson ?? undefined,
    classificationJson: d.classificationJson ?? undefined,
    faultsJson: d.faultsJson ?? undefined,
    samplesJson: d.samplesJson ?? undefined,
    aiExplanation: d.aiExplanation ?? undefined,
  });

  const pdfBase64 = encodeReportToBase64(html);

  const [report] = await db
    .insert(reportsTable)
    .values({
      experimentId: d.experimentId ?? null,
      studentName: d.studentName,
      experimentName: d.experimentName,
      collegeName: d.collegeName ?? null,
      status: "ready",
      pdfBase64,
    })
    .returning();

  res.status(201).json(report);
});

router.get("/reports/:id", async (req, res): Promise<void> => {
  const params = GetReportParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [report] = await db
    .select()
    .from(reportsTable)
    .where(eq(reportsTable.id, params.data.id));

  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  res.json(report);
});

export default router;
