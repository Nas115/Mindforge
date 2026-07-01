import { useGetDashboardSummary, useGetMoodHistory, useLogMood } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetDashboardSummaryQueryKey, getGetMoodHistoryQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Activity, Target, BookOpen, Flame, Quote, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const MOODS = [
  { value: 1, emoji: "😢", label: "Poor" },
  { value: 2, emoji: "😕", label: "Fair" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
];

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: moodHistory } = useGetMoodHistory();
  const logMood = useLogMood();

  const [selectedMood, setSelectedMood] = useState<number | null>(null);

  const handleMoodSelect = (mood: number) => {
    setSelectedMood(mood);
    logMood.mutate(
      { data: { mood } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMoodHistoryQueryKey() });
        }
      }
    );
  };

  if (isLoadingSummary) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!summary) return null;

  const progressPercent = summary.todayHabitsTotal > 0 
    ? (summary.todayHabitsCompleted / summary.todayHabitsTotal) * 100 
    : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
        <p className="text-muted-foreground">{format(new Date(), "EEEE, MMMM do")}</p>
      </header>

      {/* Quote */}
      <div className="relative p-6 rounded-2xl bg-gradient-to-r from-primary/10 to-transparent border border-primary/20 overflow-hidden">
        <Quote className="absolute -top-4 -left-4 w-24 h-24 text-primary/10 -rotate-12" />
        <div className="relative z-10">
          <p className="text-lg md:text-xl font-serif italic text-foreground/90">"{summary.dailyQuote}"</p>
        </div>
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-card/50 backdrop-blur-xl border border-border flex flex-col gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Activity className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-medium">Daily Habits</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold">{summary.todayHabitsCompleted}</span>
            <span className="text-muted-foreground">/ {summary.todayHabitsTotal}</span>
          </div>
          <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
            <div 
              className="h-full bg-blue-500 transition-all duration-1000 ease-out" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card/50 backdrop-blur-xl border border-border flex flex-col gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Flame className="w-4 h-4 text-orange-400" />
            <span className="text-sm font-medium">Longest Streak</span>
          </div>
          <div className="flex items-baseline gap-2 mt-auto">
            <span className="text-3xl font-bold">{summary.longestStreak}</span>
            <span className="text-muted-foreground">days</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card/50 backdrop-blur-xl border border-border flex flex-col gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Target className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium">Active Goals</span>
          </div>
          <div className="flex items-baseline gap-2 mt-auto">
            <span className="text-3xl font-bold">{summary.activeGoals}</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card/50 backdrop-blur-xl border border-border flex flex-col gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <BookOpen className="w-4 h-4 text-green-400" />
            <span className="text-sm font-medium">Entries This Week</span>
          </div>
          <div className="flex items-baseline gap-2 mt-auto">
            <span className="text-3xl font-bold">{summary.journalEntriesThisWeek}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Mood Check-in */}
        <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-xl border border-border">
          <h2 className="text-lg font-bold mb-4">Mood Check-in</h2>
          {summary.todayMood ? (
            <div className="flex flex-col items-center justify-center p-8 bg-white/5 rounded-xl border border-white/5">
              <span className="text-6xl mb-4">{MOODS.find(m => m.value === summary.todayMood)?.emoji}</span>
              <p className="text-lg font-medium text-foreground">Mood Logged Today</p>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-muted-foreground">How are you feeling today?</p>
              <div className="flex justify-between">
                {MOODS.map((mood) => (
                  <button
                    key={mood.value}
                    onClick={() => handleMoodSelect(mood.value)}
                    disabled={logMood.isPending}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-xl transition-all hover:bg-white/5",
                      selectedMood === mood.value ? "bg-primary/20 scale-110" : ""
                    )}
                  >
                    <span className="text-4xl">{mood.emoji}</span>
                    <span className="text-xs font-medium text-muted-foreground">{mood.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Habits */}
        <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-xl border border-border flex flex-col">
          <h2 className="text-lg font-bold mb-4">Recent Habits</h2>
          {summary.recentHabits.length > 0 ? (
            <div className="space-y-3 flex-1">
              {summary.recentHabits.slice(0, 4).map((habit) => (
                <div key={habit.id} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                      {habit.icon || habit.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{habit.name}</p>
                      <p className="text-xs text-muted-foreground">{habit.category}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Flame className={cn("w-4 h-4", habit.currentStreak > 0 ? "text-orange-400" : "text-muted")} />
                    <span className="text-sm font-bold">{habit.currentStreak}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm p-8 bg-white/5 rounded-xl border border-white/5">
              No habits created yet.
            </div>
          )}
        </div>
      </div>

    </div>
  );
}