import { Router } from "express";
import { db } from "@workspace/db";
import {
  habitsTable,
  habitCompletionsTable,
  goalsTable,
  journalEntriesTable,
  moodEntriesTable,
} from "@workspace/db";
import { eq, and, gte, desc } from "drizzle-orm";
import { requireAuth, getUserId } from "../lib/auth";

const router = Router();

const DAILY_QUOTES = [
  "The secret of getting ahead is getting started. — Mark Twain",
  "It does not matter how slowly you go as long as you do not stop. — Confucius",
  "Success is the sum of small efforts, repeated day in and day out. — Robert Collier",
  "We are what we repeatedly do. Excellence, then, is not an act, but a habit. — Aristotle",
  "The only way to do great work is to love what you do. — Steve Jobs",
  "You don't have to be extreme, just consistent.",
  "Progress, not perfection, is the goal.",
  "Your future self is watching you right now. Make them proud.",
  "Motivation gets you started. Habit keeps you going.",
  "The pain of discipline weighs ounces. The pain of regret weighs tons.",
  "Small daily improvements over time lead to stunning results.",
  "Discipline is choosing between what you want now and what you want most.",
];

function getDailyQuote() {
  const day = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  return DAILY_QUOTES[day % DAILY_QUOTES.length];
}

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

// GET /dashboard/summary
router.get("/summary", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const today = startOfDay(new Date());
    const weekStart = startOfWeek(new Date());

    const habits = await db
      .select()
      .from(habitsTable)
      .where(eq(habitsTable.userId, userId));

    // Check completions today
    const todayCompletions = await db
      .select()
      .from(habitCompletionsTable)
      .where(gte(habitCompletionsTable.completedAt, today));

    const completedHabitIds = new Set(todayCompletions.map((c) => c.habitId));
    const recentHabits = habits.slice(0, 4).map((h) => ({
      ...h,
      currentStreak: 0,
      longestStreak: 0,
      completionRate: 0,
      completedToday: completedHabitIds.has(h.id),
    }));

    // Active goals
    const activeGoals = await db
      .select()
      .from(goalsTable)
      .where(and(eq(goalsTable.userId, userId), eq(goalsTable.status, "active")));

    // Journal entries this week
    const weeklyEntries = await db
      .select()
      .from(journalEntriesTable)
      .where(
        and(
          eq(journalEntriesTable.userId, userId),
          gte(journalEntriesTable.createdAt, weekStart),
        ),
      );

    // Today's mood
    const todayMoodEntries = await db
      .select()
      .from(moodEntriesTable)
      .where(
        and(
          eq(moodEntriesTable.userId, userId),
          gte(moodEntriesTable.loggedAt, today),
        ),
      )
      .orderBy(desc(moodEntriesTable.loggedAt))
      .limit(1);

    // Longest streak
    let longestStreak = 0;
    for (const habit of habits) {
      const completions = await db
        .select()
        .from(habitCompletionsTable)
        .where(eq(habitCompletionsTable.habitId, habit.id))
        .orderBy(desc(habitCompletionsTable.completedAt));
      const dates = new Set(
        completions.map((c) => startOfDay(c.completedAt).getTime()),
      );
      let streak = 0;
      let check = new Date(today);
      while (dates.has(check.getTime())) {
        streak++;
        check.setDate(check.getDate() - 1);
      }
      if (streak > longestStreak) longestStreak = streak;
    }

    res.json({
      todayHabitsTotal: habits.length,
      todayHabitsCompleted: habits.filter((h) => completedHabitIds.has(h.id))
        .length,
      longestStreak,
      activeGoals: activeGoals.length,
      journalEntriesThisWeek: weeklyEntries.length,
      todayMood: todayMoodEntries[0]?.mood ?? null,
      dailyQuote: getDailyQuote(),
      recentHabits,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get dashboard summary" });
  }
});

// POST /dashboard/mood
router.post("/mood", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { mood, note } = req.body;
    const [entry] = await db
      .insert(moodEntriesTable)
      .values({ userId, mood, note })
      .returning();
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: "Failed to log mood" });
  }
});

// GET /dashboard/mood/history
router.get("/mood/history", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const entries = await db
      .select()
      .from(moodEntriesTable)
      .where(
        and(
          eq(moodEntriesTable.userId, userId),
          gte(moodEntriesTable.loggedAt, thirtyDaysAgo),
        ),
      )
      .orderBy(desc(moodEntriesTable.loggedAt));
    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: "Failed to get mood history" });
  }
});

export default router;
