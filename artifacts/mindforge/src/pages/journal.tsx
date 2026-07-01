import { useState, useRef, useCallback, useEffect } from "react";
import { 
  useListJournalEntries, 
  useCreateJournalEntry, 
  useUpdateJournalEntry,
  useDeleteJournalEntry,
  getListJournalEntriesQueryKey,
  getGetJournalEntryQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Trash2, Calendar, FileText, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const MOODS = [
  { value: 1, emoji: "😢" },
  { value: 2, emoji: "😕" },
  { value: 3, emoji: "😐" },
  { value: 4, emoji: "🙂" },
  { value: 5, emoji: "😄" },
];

export default function Journal() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  
  const { data: entries, isLoading } = useListJournalEntries({ search: search || undefined });
  const createEntry = useCreateJournalEntry();
  const updateEntry = useUpdateJournalEntry();
  const deleteEntry = useDeleteJournalEntry();

  const activeEntry = entries?.find(e => e.id === activeId);

  // Auto-save logic
  const [localTitle, setLocalTitle] = useState("");
  const [localContent, setLocalContent] = useState("");
  const [localMood, setLocalMood] = useState<number | null>(null);

  const initRef = useRef<number | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (activeEntry && initRef.current !== activeEntry.id) {
      initRef.current = activeEntry.id;
      setLocalTitle(activeEntry.title || "");
      setLocalContent(activeEntry.content || "");
      setLocalMood(activeEntry.mood || null);
    } else if (!activeEntry) {
      initRef.current = null;
      setLocalTitle("");
      setLocalContent("");
      setLocalMood(null);
    }
  }, [activeEntry]);

  const handleContentChange = (content: string) => {
    setLocalContent(content);
    scheduleSave(localTitle, content, localMood);
  };

  const handleTitleChange = (title: string) => {
    setLocalTitle(title);
    scheduleSave(title, localContent, localMood);
  };

  const handleMoodChange = (mood: number) => {
    setLocalMood(mood);
    scheduleSave(localTitle, localContent, mood);
  };

  const scheduleSave = (title: string, content: string, mood: number | null) => {
    if (!activeId) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    
    saveTimeoutRef.current = setTimeout(() => {
      updateEntry.mutate(
        { id: activeId, data: { title, content, mood: mood || undefined } },
        {
          onSuccess: (data) => {
            queryClient.setQueryData(getListJournalEntriesQueryKey({ search: search || undefined }), (old: any) => {
              if (!old) return old;
              return old.map((e: any) => e.id === data.id ? data : e);
            });
          }
        }
      );
    }, 1000);
  };

  const handleCreate = () => {
    createEntry.mutate(
      { data: { title: "New Entry", content: "", mood: 3 } },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: getListJournalEntriesQueryKey() });
          setActiveId(data.id);
        }
      }
    );
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    deleteEntry.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJournalEntriesQueryKey() });
          if (activeId === id) setActiveId(null);
        }
      }
    );
  };

  return (
    <div className="flex h-full bg-background relative overflow-hidden">
      {/* Sidebar List */}
      <aside className="w-80 border-r border-border flex flex-col bg-card/30 backdrop-blur-xl shrink-0">
        <div className="p-4 border-b border-border space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input 
              type="text"
              placeholder="Search entries..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-black/20 border border-border rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-primary/50 transition-colors"
            />
          </div>
          <button
            onClick={handleCreate}
            disabled={createEntry.isPending}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 py-2.5 rounded-lg font-medium transition-colors shadow-lg shadow-primary/20"
          >
            <Plus className="w-4 h-4" />
            New Entry
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {isLoading ? (
            <div className="flex justify-center p-4"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
          ) : entries?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">No entries found.</div>
          ) : (
            entries?.map((entry) => (
              <button
                key={entry.id}
                onClick={() => setActiveId(entry.id)}
                className={cn(
                  "w-full text-left p-4 rounded-xl transition-all group border",
                  activeId === entry.id 
                    ? "bg-primary/10 border-primary/30" 
                    : "bg-white/5 border-transparent hover:border-white/10 hover:bg-white/10"
                )}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-foreground truncate pr-2">{entry.title || "Untitled"}</h3>
                  <span className="text-lg leading-none">{MOODS.find(m => m.value === entry.mood)?.emoji}</span>
                </div>
                <p className="text-xs text-muted-foreground truncate mb-2">
                  {entry.content.replace(/<[^>]*>?/gm, '') || "No content"}
                </p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                    <Calendar className="w-3 h-3" />
                    {format(new Date(entry.createdAt), "MMM d")}
                  </div>
                  <Trash2 
                    className="w-4 h-4 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" 
                    onClick={(e) => handleDelete(e, entry.id)}
                  />
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Editor */}
      <main className="flex-1 flex flex-col min-w-0 bg-background relative">
        {!activeId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
            <FileText className="w-16 h-16 mb-4 opacity-20" />
            <p>Select an entry to edit or create a new one.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto p-8 lg:p-12 space-y-8">
              {/* Meta header */}
              <div className="flex items-center justify-between border-b border-border/50 pb-6">
                <div className="flex items-center gap-4">
                  <p className="text-sm font-mono text-muted-foreground">
                    {activeEntry && format(new Date(activeEntry.createdAt), "EEEE, MMMM do, yyyy")}
                  </p>
                  <div className="flex items-center gap-1 bg-white/5 rounded-full p-1 border border-white/5">
                    {MOODS.map(mood => (
                      <button
                        key={mood.value}
                        onClick={() => handleMoodChange(mood.value)}
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center transition-all text-lg",
                          localMood === mood.value ? "bg-primary/20 scale-110" : "hover:bg-white/10 grayscale opacity-50 hover:grayscale-0 hover:opacity-100"
                        )}
                      >
                        {mood.emoji}
                      </button>
                    ))}
                  </div>
                </div>
                {updateEntry.isPending && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
              </div>

              {/* Title input */}
              <input
                type="text"
                value={localTitle}
                onChange={e => handleTitleChange(e.target.value)}
                placeholder="Entry Title..."
                className="w-full bg-transparent text-4xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none"
              />

              {/* Content textarea */}
              <textarea
                value={localContent}
                onChange={e => handleContentChange(e.target.value)}
                placeholder="What's on your mind today?"
                className="w-full h-[60vh] bg-transparent text-lg text-foreground/90 placeholder:text-muted-foreground/50 resize-none focus:outline-none leading-relaxed"
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}