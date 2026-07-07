import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import waveformRouter from "./waveform/index.js";
import chatRouter from "./chat/index.js";
import experimentsRouter from "./experiments/index.js";
import reportsRouter from "./reports/index.js";
import learningRouter from "./learning/index.js";
import dashboardRouter from "./dashboard/index.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(waveformRouter);
router.use(chatRouter);
router.use(experimentsRouter);
router.use(reportsRouter);
router.use(learningRouter);
router.use(dashboardRouter);

export default router;
