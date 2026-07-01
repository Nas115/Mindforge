import { Router } from "express";
import { db } from "@workspace/db";
import { habitsTable, habitCompletionsTable } from "@workspace/db";
import { eq, and, gte, desc, sql } from "drizzle-orm";
import { requireAuth, getUserId } from "../lib/auth";

const router = Router();

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

async function computeHabitStats(habitId: number, frequency: string) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const completions = await db
    .select()
    .from(habitCompletionsTable)
    .where(
      and(
        eq(habitCompletionsTable.habitId, habitId),
        gte(habitCompletionsTable.completedAt, thirtyDaysAgo),
      ),
    )
    .orderBy(desc(habitCompletionsTable.completedAt));

  const today = startOfDay(new Date());
  const completedToday = completions.some(
    (c) => startOfDay(c.completedAt).getTime() === today.getTime(),
  );

  // Calculate current streak
  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  const allCompletions = await db
    .select()
    .from(habitCompletionsTable)
    .where(eq(habitCompletionsTable.habitId, habitId))
    .orderBy(desc(habitCompletionsTable.completedAt));

  const completionDates = new Set(
    allCompletions.map((c) => startOfDay(c.completedAt).getTime()),
  );

  let check = new Date(today);
  if (!completionDates.has(check.getTime())) {
    check.setDate(check.getDate() - 1);
  }

  while (completionDates.has(check.getTime())) {
    currentStreak++;
    check.setDate(check.getDate() - 1);
  }

  // Longest streak (simplified: count unique days)
  const sortedDays = Array.from(completionDates).sort((a, b) => a - b);
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0 || sortedDays[i] - sortedDays[i - 1] > 86400000) {
      tempStreak = 1;
    } else {
      tempStreak++;
    }
    if (tempStreak > longestStreak) longestStreak = tempStreak;
  }

  const completionRate =
    completions.length > 0 ? Math.min(completions.length / 30, 1) : 0;

  return { currentStreak, longestStreak, completionRate, completedToday };
}

// GET /habits
router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const habits = await db
      .select()
      .from(habitsTable)
      .where(eq(habitsTable.userId, userId))
      .orderBy(desc(habitsTable.createdAt));

    const habitsWithStats = await Promise.all(
      habits.map(async (habit) => {
        const stats = await computeHabitStats(habit.id, habit.frequency);
        return { ...habit, ...stats };
      }),
    );

    res.json(habitsWithStats);
  } catch (err) {
    res.status(500).json({ error: "Failed to list habits" });
  }
});

// POST /habits
router.post("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { name, description, category, frequency, targetDays, color, icon } =
      req.body;
    const [habit] = await db
      .insert(habitsTable)
      .values({
        userId,
        name,
        description,
        category,
        frequency: frequency ?? "daily",
        targetDays: targetDays ?? 7,
        color,
        icon,
      })
      .returning();
    const stats = await computeHabitStats(habit.id, habit.frequency);
    res.status(201).json({ ...habit, ...stats });
  } catch (err) {
    res.status(500).json({ error: "Failed to create habit" });
  }
});

// GET /habits/stats/summary
router.get("/stats/summary", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const habits = await db
      .select()
      .from(habitsTable)
      .where(eq(habitsTable.userId, userId));

    const habitsWithStats = await Promise.all(
      habits.map(async (habit) => {
        const stats = await computeHabitStats(habit.id, habit.frequency);
        return { ...habit, ...stats };
      }),
    );

    const today = startOfDay(new Date());
    const completedToday = habitsWithStats.filter((h) => h.completedToday).length;
    const longestStreak = habitsWithStats.reduce(
      (max, h) => Math.max(max, h.longestStreak),
      0,
    );
    const averageCompletionRate =
      habitsWithStats.length > 0
        ? habitsWithStats.reduce((sum, h) => sum + h.completionRate, 0) /
          habitsWithStats.length
        : 0;

    res.json({
      totalHabits: habits.length,
      completedToday,
      longestStreak,
      averageCompletionRate,
      topHabits: habitsWithStats.slice(0, 3),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get habit stats" });
  }
});

// GET /habits/:id
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const [habit] = await db
      .select()
      .from(habitsTable)
      .where(and(eq(habitsTable.id, id), eq(habitsTable.userId, userId)));
    if (!habit) return void res.status(404).json({ error: "Not found" });
    const stats = await computeHabitStats(habit.id, habit.frequency);
    res.json({ ...habit, ...stats });
  } catch (err) {
    res.status(500).json({ error: "Failed to get habit" });
  }
});

// PATCH /habits/:id
router.patch("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const { name, description, category, frequency, targetDays, color, icon } =
      req.body;
    const [habit] = await db
      .update(habitsTable)
      .set({
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(category !== undefined && { category }),
        ...(frequency !== undefined && { frequency }),
        ...(targetDays !== undefined && { targetDays }),
        ...(color !== undefined && { color }),
        ...(icon !== undefined && { icon }),
        updatedAt: new Date(),
      })
      .where(and(eq(habitsTable.id, id), eq(habitsTable.userId, userId)))
      .returning();
    if (!habit) return void res.status(404).json({ error: "Not found" });
    const stats = await computeHabitStats(habit.id, habit.frequency);
    res.json({ ...habit, ...stats });
  } catch (err) {
    res.status(500).json({ error: "Failed to update habit" });
  }
});

// DELETE /habits/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    await db
      .delete(habitsTable)
      .where(and(eq(habitsTable.id, id), eq(habitsTable.userId, userId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete habit" });
  }
});

// GET /habits/:id/completions
router.get("/:id/completions", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const completions = await db
      .select()
      .from(habitCompletionsTable)
      .where(eq(habitCompletionsTable.habitId, id))
      .orderBy(desc(habitCompletionsTable.completedAt));
    res.json(completions);
  } catch (err) {
    res.status(500).json({ error: "Failed to list completions" });
  }
});

// POST /habits/:id/completions
router.post("/:id/completions", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { note, completedAt } = req.body;
    const [completion] = await db
      .insert(habitCompletionsTable)
      .values({
        habitId: id,
        note,
        completedAt: completedAt ? new Date(completedAt) : new Date(),
      })
      .returning();
    res.status(201).json(completion);
  } catch (err) {
    res.status(500).json({ error: "Failed to log completion" });
  }
});

export default router;
