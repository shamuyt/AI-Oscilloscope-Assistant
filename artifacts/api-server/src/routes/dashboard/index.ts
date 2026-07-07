import { Router, type IRouter } from "express";
import { count } from "drizzle-orm";
import { db, experimentsTable, reportsTable, chatConversationsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const [expCount] = await db.select({ cnt: count() }).from(experimentsTable);
  const [repCount] = await db.select({ cnt: count() }).from(reportsTable);
  const [convCount] = await db.select({ cnt: count() }).from(chatConversationsTable);

  const recentExperiments = await db
    .select()
    .from(experimentsTable)
    .orderBy(experimentsTable.createdAt)
    .limit(5);

  // Signal type breakdown
  const allExps = await db.select({ signalType: experimentsTable.signalType }).from(experimentsTable);
  const sigMap: Record<string, number> = {};
  for (const e of allExps) {
    sigMap[e.signalType] = (sigMap[e.signalType] ?? 0) + 1;
  }
  const signalTypeBreakdown = Object.entries(sigMap).map(([label, cnt]) => ({ label, count: cnt }));

  // Fault type breakdown from faultsJson
  const withFaults = await db.select({ faultsJson: experimentsTable.faultsJson }).from(experimentsTable);
  const faultMap: Record<string, number> = {};
  for (const e of withFaults) {
    if (!e.faultsJson) continue;
    try {
      const fd = JSON.parse(e.faultsJson);
      for (const f of fd.faults ?? []) {
        const name = f.name ?? "Unknown";
        faultMap[name] = (faultMap[name] ?? 0) + 1;
      }
    } catch {
      // skip invalid JSON
    }
  }
  const faultTypeBreakdown = Object.entries(faultMap).map(([label, cnt]) => ({ label, count: cnt }));

  res.json({
    totalExperiments: Number(expCount?.cnt ?? 0),
    totalReports: Number(repCount?.cnt ?? 0),
    totalConversations: Number(convCount?.cnt ?? 0),
    recentExperiments,
    signalTypeBreakdown,
    faultTypeBreakdown,
  });
});

export default router;
