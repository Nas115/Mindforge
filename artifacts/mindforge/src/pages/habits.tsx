import { 
  useListHabits, 
  useCreateHabit, 
  useUpdateHabit, 
  useDeleteHabit, 
  useLogHabitCompletion,
  useGetHabitStats,
  getListHabitsQueryKey,
  getGetHabitStatsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Flame, Check, MoreVertical, Loader2, Target } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Habits() {
  const queryClient = useQueryClient();
  const { data: habits, isLoading } = useListHabits();
  const { data: stats } = useGetHabitStats();
  
  const createHabit = useCreateHabit();
  const logCompletion = useLogHabitCompletion();
  const deleteHabit = useDeleteHabit();

  const handleCreate = () => {
    createHabit.mutate(
      { 
        data: { 
          name: "New Habit", 
          category: "Fitness", 
          frequency: "daily", 
          targetDays: 7 
        } 
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListHabitsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHabitStatsQueryKey() });
        }
      }
    );
  };

  const handleComplete = (id: number) => {
    logCompletion.mutate(
      { id, data: {} },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListHabitsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHabitStatsQueryKey() });
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteHabit.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListHabitsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHabitStatsQueryKey() });
        }
      }
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 pb-32">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Neural Pathways</h1>
          <p className="text-muted-foreground mt-1">Consistency builds the brain.</p>
        </div>
        <button
          onClick={handleCreate}
          disabled={createHabit.isPending}
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" />
          Add Habit
        </button>
      </header>

      {/* Stats Summary */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-sm text-muted-foreground mb-1">Total Habits</p>
            <p className="text-2xl font-bold">{stats.totalHabits}</p>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-sm text-muted-foreground mb-1">Completed Today</p>
            <p className="text-2xl font-bold text-green-400">{stats.completedToday}</p>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-sm text-muted-foreground mb-1">Longest Streak</p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold text-orange-400">{stats.longestStreak}</p>
              <Flame className="w-4 h-4 text-orange-400" />
            </div>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-sm text-muted-foreground mb-1">Avg Completion</p>
            <p className="text-2xl font-bold text-primary">{Math.round(stats.averageCompletionRate)}%</p>
          </div>
        </div>
      )}

      {/* Habits Grid */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : habits?.length === 0 ? (
        <div className="text-center py-24 border border-dashed border-border rounded-2xl bg-white/5">
          <Target className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium">No habits forged yet</h3>
          <p className="text-muted-foreground mt-2 max-w-sm mx-auto">
            Start building your optimal self by creating your first neural pathway.
          </p>
          <button
            onClick={handleCreate}
            className="mt-6 text-primary font-medium hover:underline"
          >
            Create first habit
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {habits?.map((habit) => (
            <div 
              key={habit.id} 
              className={cn(
                "p-5 rounded-2xl bg-card border transition-all duration-300 relative group overflow-hidden",
                habit.completedToday ? "border-green-500/30 bg-green-500/5" : "border-border hover:border-primary/50"
              )}
            >
              {/* Background glow if completed */}
              {habit.completedToday && (
                <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/10 blur-3xl pointer-events-none" />
              )}
              
              <div className="flex justify-between items-start mb-4 relative z-10">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg",
                    habit.completedToday ? "bg-green-500/20 text-green-400" : "bg-primary/20 text-primary"
                  )}>
                    {habit.icon || habit.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground truncate max-w-[150px]">{habit.name}</h3>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">{habit.category}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => handleDelete(habit.id)}
                    className="p-1.5 rounded-md hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mt-6 relative z-10">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-orange-500/10">
                    <Flame className={cn("w-4 h-4", habit.currentStreak > 0 ? "text-orange-400" : "text-muted-foreground")} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Streak</p>
                    <p className="text-sm font-bold">{habit.currentStreak} days</p>
                  </div>
                </div>
                
                <button
                  onClick={() => handleComplete(habit.id)}
                  disabled={habit.completedToday || logCompletion.isPending}
                  className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center transition-all",
                    habit.completedToday 
                      ? "bg-green-500 text-white cursor-default" 
                      : "bg-white/5 border border-white/10 text-muted-foreground hover:bg-primary/20 hover:text-primary hover:border-primary/30"
                  )}
                >
                  <Check className={cn("w-5 h-5", habit.completedToday ? "opacity-100" : "opacity-50")} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Needed Trash2 icon since I forgot to import it
import { Trash2 } from "lucide-react";