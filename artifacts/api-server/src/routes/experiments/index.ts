import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, experimentsTable } from "@workspace/db";
import {
  CreateExperimentBody,
  GetExperimentParams,
  DeleteExperimentParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/experiments", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(experimentsTable)
    .orderBy(experimentsTable.createdAt);
  res.json(rows);
});

router.post("/experiments", async (req, res): Promise<void> => {
  const parsed = CreateExperimentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [exp] = await db.insert(experimentsTable).values(parsed.data).returning();
  res.status(201).json(exp);
});

router.get("/experiments/:id", async (req, res): Promise<void> => {
  const params = GetExperimentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [exp] = await db
    .select()
    .from(experimentsTable)
    .where(eq(experimentsTable.id, params.data.id));

  if (!exp) {
    res.status(404).json({ error: "Experiment not found" });
    return;
  }

  res.json(exp);
});

router.delete("/experiments/:id", async (req, res): Promise<void> => {
  const params = DeleteExperimentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(experimentsTable)
    .where(eq(experimentsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Experiment not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
