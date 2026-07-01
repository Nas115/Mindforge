import { Router } from "express";
import { db } from "@workspace/db";
import { journalEntriesTable } from "@workspace/db";
import { eq, and, ilike, desc, or } from "drizzle-orm";
import { requireAuth, getUserId } from "../lib/auth";

const router = Router();

// GET /journal
router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const search = req.query.search as string | undefined;

    let query = db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.userId, userId));

    const entries = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.userId, userId))
      .orderBy(desc(journalEntriesTable.createdAt));

    if (search) {
      const filtered = entries.filter(
        (e) =>
          e.content.toLowerCase().includes(search.toLowerCase()) ||
          (e.title && e.title.toLowerCase().includes(search.toLowerCase())) ||
          e.tags.some((t) => t.toLowerCase().includes(search.toLowerCase())),
      );
      return void res.json(filtered);
    }

    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: "Failed to list journal entries" });
  }
});

// POST /journal
router.post("/", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { title, content, mood, tags } = req.body;
    const [entry] = await db
      .insert(journalEntriesTable)
      .values({
        userId,
        title,
        content,
        mood,
        tags: tags ?? [],
      })
      .returning();
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: "Failed to create journal entry" });
  }
});

// GET /journal/:id
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const [entry] = await db
      .select()
      .from(journalEntriesTable)
      .where(
        and(
          eq(journalEntriesTable.id, id),
          eq(journalEntriesTable.userId, userId),
        ),
      );
    if (!entry) return void res.status(404).json({ error: "Not found" });
    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: "Failed to get journal entry" });
  }
});

// PATCH /journal/:id
router.patch("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const { title, content, mood, tags } = req.body;
    const [entry] = await db
      .update(journalEntriesTable)
      .set({
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(mood !== undefined && { mood }),
        ...(tags !== undefined && { tags }),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(journalEntriesTable.id, id),
          eq(journalEntriesTable.userId, userId),
        ),
      )
      .returning();
    if (!entry) return void res.status(404).json({ error: "Not found" });
    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: "Failed to update journal entry" });
  }
});

// DELETE /journal/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    await db
      .delete(journalEntriesTable)
      .where(
        and(
          eq(journalEntriesTable.id, id),
          eq(journalEntriesTable.userId, userId),
        ),
      );
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete journal entry" });
  }
});

export default router;
