import { Router } from "express";
import { db } from "@workspace/db";
import { goalsTable, milestonesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, getUserId } from "../lib/auth";

const router = Router();

async function computeGoalCompletion(goalId: number): Promise<number> {
  const milestones = await db
    .select()
    .from(milestonesTable)
    .where(eq(milestonesTable.goalId, goalId));
  if (milestones.length === 0) return 0;
  const completed = milestones.filter((m) => m.completed).length;
  return (completed / milestones.length) * 100;
}

// GET /goals
router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const goals = await db
      .select()
      .from(goalsTable)
      .where(eq(goalsTable.userId, userId))
      .orderBy(desc(goalsTable.createdAt));

    const goalsWithCompletion = await Promise.all(
      goals.map(async (goal) => ({
        ...goal,
        completionPercent: await computeGoalCompletion(goal.id),
      })),
    );
    res.json(goalsWithCompletion);
  } catch (err) {
    res.status(500).json({ error: "Failed to list goals" });
  }
});

// POST /goals
router.post("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { title, description, category, targetDate } = req.body;
    const [goal] = await db
      .insert(goalsTable)
      .values({
        userId,
        title,
        description,
        category,
        targetDate: targetDate ? new Date(targetDate) : undefined,
      })
      .returning();
    res.status(201).json({ ...goal, completionPercent: 0 });
  } catch (err) {
    res.status(500).json({ error: "Failed to create goal" });
  }
});

// GET /goals/:id
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const [goal] = await db
      .select()
      .from(goalsTable)
      .where(and(eq(goalsTable.id, id), eq(goalsTable.userId, userId)));
    if (!goal) return void res.status(404).json({ error: "Not found" });

    const milestones = await db
      .select()
      .from(milestonesTable)
      .where(eq(milestonesTable.goalId, id))
      .orderBy(milestonesTable.createdAt);

    const completionPercent = await computeGoalCompletion(id);
    res.json({ ...goal, completionPercent, milestones });
  } catch (err) {
    res.status(500).json({ error: "Failed to get goal" });
  }
});

// PATCH /goals/:id
router.patch("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const { title, description, category, targetDate, status } = req.body;
    const [goal] = await db
      .update(goalsTable)
      .set({
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(category !== undefined && { category }),
        ...(targetDate !== undefined && { targetDate: new Date(targetDate) }),
        ...(status !== undefined && { status }),
        updatedAt: new Date(),
      })
      .where(and(eq(goalsTable.id, id), eq(goalsTable.userId, userId)))
      .returning();
    if (!goal) return void res.status(404).json({ error: "Not found" });
    const completionPercent = await computeGoalCompletion(id);
    res.json({ ...goal, completionPercent });
  } catch (err) {
    res.status(500).json({ error: "Failed to update goal" });
  }
});

// DELETE /goals/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    await db
      .delete(goalsTable)
      .where(and(eq(goalsTable.id, id), eq(goalsTable.userId, userId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete goal" });
  }
});

// POST /goals/:id/milestones
router.post("/:id/milestones", requireAuth, async (req, res) => {
  try {
    const goalId = parseInt(req.params.id);
    const { title, description, dueDate } = req.body;
    const [milestone] = await db
      .insert(milestonesTable)
      .values({
        goalId,
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : undefined,
      })
      .returning();
    res.status(201).json(milestone);
  } catch (err) {
    res.status(500).json({ error: "Failed to create milestone" });
  }
});

export default router;
