import { pgTable, text, timestamp, integer, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const moodEntriesTable = pgTable("mood_entries", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  mood: integer("mood").notNull(), // 1-5
  note: text("note"),
  loggedAt: timestamp("logged_at").defaultNow().notNull(),
});

export const insertMoodEntrySchema = createInsertSchema(moodEntriesTable).omit({ id: true });
export type MoodEntry = typeof moodEntriesTable.$inferSelect;
export type InsertMoodEntry = z.infer<typeof insertMoodEntrySchema>;
