import { Router } from "express";
import { db } from "@workspace/db";
import { milestonesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

// PATCH /milestones/:id
router.patch("/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, completed, dueDate } = req.body;
    const [milestone] = await db
      .update(milestonesTable)
      .set({
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(completed !== undefined && { completed }),
        ...(dueDate !== undefined && { dueDate: new Date(dueDate) }),
      })
      .where(eq(milestonesTable.id, id))
      .returning();
    if (!milestone) return void res.status(404).json({ error: "Not found" });
    res.json(milestone);
  } catch (err) {
    res.status(500).json({ error: "Failed to update milestone" });
  }
});

// DELETE /milestones/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(milestonesTable).where(eq(milestonesTable.id, id));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete milestone" });
  }
});

export default router;
