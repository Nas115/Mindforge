import { useState, useRef, useEffect } from "react";
import { 
  useListOpenaiConversations, 
  useGetOpenaiConversation, 
  useCreateOpenaiConversation,
  useDeleteOpenaiConversation,
  getGetOpenaiConversationQueryKey,
  getListOpenaiConversationsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, MessageSquare, Trash2, Send, Bot, User, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const CATEGORIES = [
  "Fitness", "Nutrition", "Sleep", "Productivity", "Discipline", 
  "Confidence", "Anxiety", "Stress", "Learning", "Memory", "Motivation"
];

export default function Chat() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedContent, setStreamedContent] = useState("");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const { data: conversations, isLoading: isLoadingConvos } = useListOpenaiConversations();
  const { data: activeConversation, isLoading: isLoadingMessages } = useGetOpenaiConversation(
    activeId!,
    { query: { enabled: !!activeId, queryKey: getGetOpenaiConversationQueryKey(activeId!) } }
  );

  const createConvo = useCreateOpenaiConversation();
  const deleteConvo = useDeleteOpenaiConversation();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeConversation?.messages, streamedContent]);

  useEffect(() => {
    if (conversations?.length && !activeId) {
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId]);

  const handleCreate = (category?: string) => {
    createConvo.mutate(
      { data: { title: `New Chat${category ? ` - ${category}` : ''}`, category } },
      {
        onSuccess: (newConvo) => {
          queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
          setActiveId(newConvo.id);
        }
      }
    );
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    deleteConvo.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
          if (activeId === id) setActiveId(null);
        }
      }
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeId || isStreaming) return;

    const userMessage = input;
    setInput("");
    setIsStreaming(true);
    setStreamedContent("");

    // Optimistically update cache to show user message immediately
    queryClient.setQueryData(
      getGetOpenaiConversationQueryKey(activeId),
      (old: any) => {
        if (!old) return old;
        return {
          ...old,
          messages: [
            ...old.messages,
            { id: Date.now(), role: "user", content: userMessage, createdAt: new Date().toISOString() }
          ]
        };
      }
    );

    try {
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}/api/openai/conversations/${activeId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: userMessage }),
        credentials: "include",
      });

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.done) {
                // Done streaming, refetch actual data
                queryClient.invalidateQueries({ queryKey: getGetOpenaiConversationQueryKey(activeId) });
                setIsStreaming(false);
                return;
              }
              if (json.content) {
                setStreamedContent(prev => prev + json.content);
              }
            } catch (err) {
              console.error("Parse error", err);
            }
          }
        }
      }
    } catch (err) {
      console.error("Stream error", err);
      setIsStreaming(false);
      queryClient.invalidateQueries({ queryKey: getGetOpenaiConversationQueryKey(activeId) });
    }
  };

  return (
    <div className="flex h-full bg-background relative overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 border-r border-border flex flex-col bg-card/30 backdrop-blur-xl">
        <div className="p-4 border-b border-border">
          <button
            onClick={() => handleCreate()}
            className="w-full flex items-center justify-center gap-2 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 py-2.5 rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Session
          </button>
        </div>

        <div className="p-4 border-b border-border overflow-x-auto whitespace-nowrap scrollbar-hide flex gap-2">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => handleCreate(cat)}
              className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {isLoadingConvos ? (
            <div className="flex justify-center p-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : conversations?.map(convo => (
            <button
              key={convo.id}
              onClick={() => setActiveId(convo.id)}
              className={cn(
                "w-full text-left px-3 py-3 rounded-lg flex items-center gap-3 transition-colors group",
                activeId === convo.id 
                  ? "bg-primary/10 text-primary" 
                  : "hover:bg-white/5 text-muted-foreground hover:text-foreground"
              )}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium">{convo.title}</p>
                {convo.category && (
                  <p className="text-[10px] uppercase tracking-wider opacity-70 mt-0.5">{convo.category}</p>
                )}
              </div>
              <Trash2 
                className="w-4 h-4 opacity-0 group-hover:opacity-50 hover:!opacity-100 text-destructive transition-opacity" 
                onClick={(e) => handleDelete(e, convo.id)}
              />
            </button>
          ))}
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/5 via-background to-background relative">
        {!activeId ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-4">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-2xl flex items-center justify-center border border-primary/20">
                <Bot className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold">Your Personal Coach</h2>
              <p className="text-muted-foreground">
                Select a conversation or start a new session to begin exploring your potential, setting goals, or overcoming obstacles.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-32">
              <div className="max-w-3xl mx-auto space-y-6">
                {isLoadingMessages ? (
                  <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    {activeConversation?.messages.map((msg: any) => (
                      <div key={msg.id} className={cn("flex gap-4", msg.role === "user" ? "flex-row-reverse" : "")}>
                        <div className={cn(
                          "w-8 h-8 shrink-0 rounded-lg flex items-center justify-center border",
                          msg.role === "user" 
                            ? "bg-secondary border-secondary-border" 
                            : "bg-primary/20 border-primary/30 text-primary"
                        )}>
                          {msg.role === "user" ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                        </div>
                        <div className={cn(
                          "px-4 py-3 rounded-2xl max-w-[85%] leading-relaxed text-sm shadow-sm",
                          msg.role === "user" 
                            ? "bg-primary text-primary-foreground rounded-tr-none" 
                            : "bg-card border border-border rounded-tl-none text-card-foreground"
                        )}>
                          {msg.content}
                        </div>
                      </div>
                    ))}
                    {isStreaming && (
                      <div className="flex gap-4">
                        <div className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center border bg-primary/20 border-primary/30 text-primary">
                          <Bot className="w-5 h-5" />
                        </div>
                        <div className="px-4 py-3 rounded-2xl max-w-[85%] leading-relaxed text-sm shadow-sm bg-card border border-border rounded-tl-none text-card-foreground whitespace-pre-wrap">
                          {streamedContent}
                          <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse" />
                        </div>
                      </div>
                    )}
                  </>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input Area */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background via-background to-transparent">
              <div className="max-w-3xl mx-auto">
                <form 
                  onSubmit={handleSend}
                  className="relative flex items-end gap-2 bg-card border border-border rounded-2xl p-2 shadow-2xl shadow-black/50"
                >
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend(e);
                      }
                    }}
                    placeholder="Message your coach..."
                    className="flex-1 max-h-32 min-h-[44px] bg-transparent resize-none border-0 focus:ring-0 p-3 text-sm"
                    rows={1}
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isStreaming}
                    className="w-10 h-10 shrink-0 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 transition-opacity hover:bg-primary/90"
                  >
                    <Send className="w-4 h-4 ml-0.5" />
                  </button>
                </form>
                <div className="text-center mt-2">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">MindForge AI Coach Model v1.0</span>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}