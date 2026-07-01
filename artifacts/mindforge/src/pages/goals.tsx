import { 
  useListGoals, 
  useCreateGoal, 
  useGetGoal,
  useCreateMilestone,
  useUpdateMilestone,
  useDeleteGoal,
  getListGoalsQueryKey,
  getGetGoalQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Target, Plus, ChevronRight, CheckCircle2, Circle, Loader2, Flag } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Goals() {
  const queryClient = useQueryClient();
  const { data: goals, isLoading: isLoadingGoals } = useListGoals();
  const createGoal = useCreateGoal();
  const deleteGoal = useDeleteGoal();
  
  const [activeGoalId, setActiveGoalId] = useState<number | null>(null);

  const { data: activeGoal, isLoading: isLoadingGoalDetails } = useGetGoal(
    activeGoalId!,
    { query: { enabled: !!activeGoalId, queryKey: getGetGoalQueryKey(activeGoalId!) } }
  );

  const createMilestone = useCreateMilestone();
  const updateMilestone = useUpdateMilestone();

  const handleCreateGoal = () => {
    createGoal.mutate(
      { data: { title: "New Master Goal", category: "Career" } },
      {
        onSuccess: (newGoal) => {
          queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
          setActiveGoalId(newGoal.id);
        }
      }
    );
  };

  const handleAddMilestone = () => {
    if (!activeGoalId) return;
    const title = prompt("Milestone description:");
    if (!title) return;
    
    createMilestone.mutate(
      { id: activeGoalId, data: { title, description: "" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetGoalQueryKey(activeGoalId) });
        }
      }
    );
  };

  return (
    <div className="flex h-full bg-background relative">
      {/* List Sidebar */}
      <aside className="w-1/3 border-r border-border bg-card/30 backdrop-blur-xl flex flex-col min-w-[300px]">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <h2 className="font-bold text-xl flex items-center gap-2">
            <Target className="w-5 h-5 text-purple-500" />
            Objectives
          </h2>
          <button
            onClick={handleCreateGoal}
            className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center hover:bg-primary/30 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isLoadingGoals ? (
            <div className="flex justify-center p-4"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : goals?.length === 0 ? (
             <div className="text-center p-6 text-muted-foreground text-sm">No goals established.</div>
          ) : (
            goals?.map(goal => (
              <button
                key={goal.id}
                onClick={() => setActiveGoalId(goal.id)}
                className={cn(
                  "w-full text-left p-4 rounded-xl border transition-all",
                  activeGoalId === goal.id 
                    ? "bg-purple-500/10 border-purple-500/30" 
                    : "bg-card border-border hover:border-purple-500/30"
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-purple-400">{goal.category}</span>
                  <span className="text-xs font-mono text-muted-foreground">{goal.completionPercent}%</span>
                </div>
                <h3 className="font-bold text-foreground mb-3">{goal.title}</h3>
                
                {/* Progress bar */}
                <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-purple-500 rounded-full transition-all duration-500" 
                    style={{ width: `${goal.completionPercent}%` }}
                  />
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Details View */}
      <main className="flex-1 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-900/10 via-background to-background">
        {!activeGoalId ? (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            Select a goal to view details.
          </div>
        ) : isLoadingGoalDetails ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
          </div>
        ) : activeGoal ? (
          <div className="p-8 md:p-12 max-w-3xl mx-auto h-full overflow-y-auto">
            <div className="mb-12">
              <span className="inline-block px-3 py-1 rounded-full bg-purple-500/20 text-purple-400 text-xs font-bold uppercase tracking-wider mb-4 border border-purple-500/20">
                {activeGoal.category}
              </span>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">{activeGoal.title}</h1>
              {activeGoal.description && (
                <p className="text-lg text-muted-foreground">{activeGoal.description}</p>
              )}
            </div>

            <div className="p-6 rounded-2xl bg-card border border-border mb-8 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold mb-1">Overall Progress</h3>
                <p className="text-sm text-muted-foreground">Stay the course.</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-3xl font-black text-purple-400">{activeGoal.completionPercent}%</span>
                <div className="w-16 h-16 rounded-full border-4 border-black/40 relative flex items-center justify-center">
                  <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle 
                      cx="32" cy="32" r="28" 
                      fill="none" 
                      stroke="currentColor" 
                      strokeWidth="4"
                      className="text-purple-500"
                      strokeDasharray="175.9"
                      strokeDashoffset={175.9 - (175.9 * activeGoal.completionPercent) / 100}
                    />
                  </svg>
                  <Target className="w-5 h-5 text-purple-400" />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Flag className="w-5 h-5 text-purple-400" />
                  Milestones
                </h3>
                <button
                  onClick={handleAddMilestone}
                  className="text-sm font-medium text-purple-400 hover:text-purple-300"
                >
                  + Add Step
                </button>
              </div>

              <div className="space-y-3">
                {activeGoal.milestones?.length === 0 ? (
                  <p className="text-muted-foreground text-sm p-4 bg-white/5 rounded-xl border border-border border-dashed text-center">
                    Break this goal down into actionable steps.
                  </p>
                ) : (
                  activeGoal.milestones?.map((milestone: any) => (
                    <div 
                      key={milestone.id}
                      className={cn(
                        "flex items-center gap-4 p-4 rounded-xl border transition-all",
                        milestone.completed 
                          ? "bg-purple-500/5 border-purple-500/20" 
                          : "bg-card border-border"
                      )}
                    >
                      <button
                        onClick={() => updateMilestone.mutate({ 
                          id: milestone.id, 
                          data: { completed: !milestone.completed } 
                        }, {
                          onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetGoalQueryKey(activeGoal.id) })
                        })}
                        className="shrink-0"
                      >
                        {milestone.completed ? (
                          <CheckCircle2 className="w-6 h-6 text-purple-500" />
                        ) : (
                          <Circle className="w-6 h-6 text-muted-foreground hover:text-purple-400 transition-colors" />
                        )}
                      </button>
                      <div className="flex-1">
                        <p className={cn(
                          "font-medium text-sm transition-all",
                          milestone.completed ? "text-muted-foreground line-through" : "text-foreground"
                        )}>
                          {milestone.title}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            
            <div className="mt-12 pt-8 border-t border-border flex justify-end">
               <button
                 onClick={() => {
                   if (confirm("Delete this goal?")) {
                     deleteGoal.mutate({ id: activeGoal.id }, {
                       onSuccess: () => {
                         queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
                         setActiveGoalId(null);
                       }
                     });
                   }
                 }}
                 className="text-sm text-destructive hover:underline"
               >
                 Delete Goal
               </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}