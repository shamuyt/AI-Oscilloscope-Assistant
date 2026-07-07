import { Router, type IRouter } from "express";
import { getTopicSummaries, getTopicById } from "../../lib/learningData.js";

const router: IRouter = Router();

router.get("/learning/topics", (_req, res): void => {
  res.json(getTopicSummaries());
});

router.get("/learning/topics/:id", (req, res): void => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const topic = getTopicById(raw);
  if (!topic) {
    res.status(404).json({ error: "Topic not found" });
    return;
  }
  res.json(topic);
});

export default router;
