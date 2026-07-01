import { Router, type IRouter } from "express";
import healthRouter from "./health";
import habitsRouter from "./habits";
import journalRouter from "./journal";
import goalsRouter from "./goals";
import milestonesRouter from "./milestones";
import dashboardRouter from "./dashboard";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/habits", habitsRouter);
router.use("/journal", journalRouter);
router.use("/goals", goalsRouter);
router.use("/milestones", milestonesRouter);
router.use("/dashboard", dashboardRouter);
router.use("/openai", openaiRouter);

export default router;
