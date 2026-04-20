import { useState, useRef, useEffect } from "react";
import { useConversations, useCreateConversation, useDeleteConversation, useRenameConversation } from "@/hooks/use-messages";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Plus, MessageSquare, Trash2, Pencil, Check, X, Wrench, ChevronDown, ChevronRight, Calendar, CheckSquare, FileText, Timer, Calculator, Monitor, MonitorOff } from "lucide-react";
import { SettingsDialog } from "@/components/settings-dialog";
import Home from "@/pages/home";
import { ToolsPanel } from "@/components/tools-panel";
import { StarField } from "@/components/star-field";
import { cn } from "@/lib/utils";

type ActiveView = { type: "conversation"; id: number | null } | { type: "tool"; tool: "calendar" | "tasks" | "notes" | "timer" | "calculator" };

export default function MainApp() {
  const [activeView, setActiveView] = useState<ActiveView>({ type: "conversation", id: null });
  const [toolsOpen, setToolsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const overlayPopupRef = useRef<Window | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);

  const { data: conversations = [], isLoading } = useConversations();
  const { mutate: createConversation } = useCreateConversation();
  const { mutate: deleteConversation } = useDeleteConversation();
  const { mutate: renameConversation } = useRenameConversation();
  const queryClient = useQueryClient();

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId !== null) inputRef.current?.focus();
  }, [editingId]);

  const handleNewChat = () => {
    createConversation("New Chat", {
      onSuccess: (conversation) => {
        setActiveView({ type: "conversation", id: conversation.id });
      },
    });
  };

  const startEdit = (id: number, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(id);
    setEditingTitle(currentTitle);
    setDeletingId(null);
  };

  const confirmEdit = (id: number) => {
    const trimmed = editingTitle.trim();
    if (trimmed && trimmed !== conversations.find(c => c.id === id)?.title) {
      renameConversation({ id, title: trimmed });
    }
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingTitle("");
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId === id) {
      deleteConversation(id);
      if (activeView.type === "conversation" && activeView.id === id) {
        setActiveView({ type: "conversation", id: null });
      }
      setDeletingId(null);
    } else {
      setDeletingId(id);
      setEditingId(null);
    }
  };

  const TOOL_ITEMS = [
    { id: "calendar" as const, label: "Calendar", Icon: Calendar },
    { id: "tasks" as const, label: "Tasks", Icon: CheckSquare },
    { id: "notes" as const, label: "Notes", Icon: FileText },
    { id: "timer" as const, label: "Timer", Icon: Timer },
    { id: "calculator" as const, label: "Calculator", Icon: Calculator },
  ];

  // Apply dark mode on mount (space theme default)
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (!saved) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    }
  }, []);

  // BroadcastChannel: listen for overlay messages, invalidate queries when overlay sends a message
  useEffect(() => {
    const bc = new BroadcastChannel("mode_overlay");
    bcRef.current = bc;
    bc.onmessage = (e) => {
      if (e.data.type === "message_sent") {
        queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
        if (e.data.cid) {
          queryClient.invalidateQueries({ queryKey: [`/api/conversations/${e.data.cid}/messages`] });
        }
      }
    };
    return () => bc.close();
  }, [queryClient]);

  // When active conversation changes while screen sharing, update the overlay popup
  const selectedConversationId = activeView.type === "conversation" ? activeView.id : null;
  useEffect(() => {
    if (screenStream && selectedConversationId !== null) {
      bcRef.current?.postMessage({ type: "conversation", id: selectedConversationId });
    }
  }, [selectedConversationId, screenStream]);

  // Wire screen share stream to video element
  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  const startScreenShare = async () => {
    try {
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
      stream.getVideoTracks()[0].addEventListener("ended", () => {
        setScreenStream(null);
        overlayPopupRef.current?.close();
        overlayPopupRef.current = null;
      });
      setScreenStream(stream);
      // Open as a thin bottom bar
      const cid = selectedConversationId;
      const url = `/overlay${cid ? `?cid=${cid}` : ""}`;
      const sw = window.screen.availWidth || 1920;
      const sh = window.screen.availHeight || 1080;
      const popup = window.open(
        url,
        "mode-overlay",
        `width=${sw},height=72,left=0,top=${sh - 72},resizable=no,scrollbars=no,toolbar=no,menubar=no,location=no,status=no`
      );
      overlayPopupRef.current = popup;
    } catch (_) {}
  };

  const stopScreenShare = () => {
    screenStream?.getTracks().forEach(t => t.stop());
    setScreenStream(null);
    overlayPopupRef.current?.close();
    overlayPopupRef.current = null;
  };

  return (
    <div className="flex h-screen w-full bg-background relative overflow-hidden">
      <StarField />

      {/* Sidebar */}
      <div className="relative z-10 w-64 border-r border-border/50 bg-background/70 backdrop-blur-sm flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border/50 space-y-2">
          {/* M.O.D.E. branding */}
          <div className="px-1 pb-2 border-b border-border/30">
            <h2 className="text-xs font-mono font-bold tracking-[0.25em] text-primary">M.O.D.E.</h2>
            <p className="text-[8px] font-mono text-muted-foreground tracking-widest mt-0.5">MULTI-OPERATIONAL DIGITAL ENGINE</p>
          </div>
          <Button
            onClick={handleNewChat}
            className="w-full gap-2"
            data-testid="button-new-chat"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </Button>

          {/* Tools toggle button */}
          <button
            onClick={() => setToolsOpen(v => !v)}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-mono transition-colors",
              toolsOpen ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
            data-testid="button-tools-toggle"
          >
            <Wrench className="h-4 w-4" />
            <span className="flex-1 text-left">Tools</span>
            {toolsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {/* Tool sub-items */}
          {toolsOpen && (
            <div className="pl-2 space-y-0.5">
              {TOOL_ITEMS.map(({ id, label, Icon }) => {
                const isActive = activeView.type === "tool" && activeView.tool === id;
                return (
                  <button
                    key={id}
                    onClick={() => setActiveView({ type: "tool", tool: id })}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono transition-colors",
                      isActive ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                    data-testid={`button-open-tool-${id}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <SettingsDialog />
            <button
              onClick={screenStream ? stopScreenShare : startScreenShare}
              className={cn(
                "flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-mono border transition-colors",
                screenStream
                  ? "border-destructive/60 text-destructive bg-destructive/10 hover:bg-destructive/20"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
              )}
              data-testid="button-screen-share"
              title={screenStream ? "Stop sharing" : "Share Screen"}
            >
              {screenStream ? (
                <><MonitorOff className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Stop Share</span></>
              ) : (
                <><Monitor className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Share Screen</span></>
              )}
            </button>
          </div>

          {/* Screen share preview */}
          {screenStream && (
            <div className="rounded-lg overflow-hidden border border-destructive/40 bg-black">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-destructive/20">
                <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
                <span className="text-[10px] font-mono text-destructive tracking-widest">LIVE SHARE</span>
              </div>
              <video
                ref={screenVideoRef}
                autoPlay
                muted
                className="w-full"
                style={{ maxHeight: 120, objectFit: "contain", background: "#000" }}
                data-testid="video-screen-share"
              />
            </div>
          )}
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest px-4 pt-3 pb-1">Chats</p>
          {isLoading ? (
            <div className="p-4 text-xs text-muted-foreground">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground text-center">
              No conversations yet. Start a new chat!
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {conversations.map((conv) => {
                const isSelected = activeView.type === "conversation" && activeView.id === conv.id;
                const isEditing = editingId === conv.id;
                const isDeleting = deletingId === conv.id;

                return (
                  <div
                    key={conv.id}
                    onClick={() => {
                      if (!isEditing) {
                        setActiveView({ type: "conversation", id: conv.id });
                        setDeletingId(null);
                      }
                    }}
                    className={cn(
                      "group relative flex items-center gap-2 rounded-lg px-2 py-2 cursor-pointer transition-colors",
                      isSelected ? "bg-accent" : "hover:bg-accent/50",
                      isDeleting && "ring-1 ring-destructive/40"
                    )}
                    data-testid={`button-conversation-${conv.id}`}
                  >
                    <MessageSquare className={cn("h-4 w-4 flex-shrink-0", isSelected ? "text-foreground" : "text-muted-foreground")} />

                    {isEditing ? (
                      <input
                        ref={inputRef}
                        value={editingTitle}
                        onChange={e => setEditingTitle(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") confirmEdit(conv.id);
                          if (e.key === "Escape") cancelEdit();
                        }}
                        onBlur={() => confirmEdit(conv.id)}
                        onClick={e => e.stopPropagation()}
                        className="flex-1 min-w-0 bg-transparent border-b border-primary text-sm text-foreground outline-none"
                        data-testid={`input-rename-${conv.id}`}
                      />
                    ) : (
                      <span className={cn(
                        "flex-1 min-w-0 text-sm truncate",
                        isSelected ? "text-foreground font-medium" : "text-muted-foreground"
                      )}>
                        {conv.title}
                      </span>
                    )}

                    {!isEditing && (
                      <div className={cn(
                        "flex items-center gap-0.5 transition-opacity",
                        isDeleting ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      )}>
                        {isDeleting ? (
                          <>
                            <span className="text-[10px] text-destructive font-mono mr-1">DEL?</span>
                            <button
                              onClick={e => handleDelete(conv.id, e)}
                              className="p-1 rounded hover:bg-destructive/20 text-destructive"
                              title="Confirm delete"
                              data-testid={`button-confirm-delete-${conv.id}`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={e => { e.stopPropagation(); setDeletingId(null); }}
                              className="p-1 rounded hover:bg-muted text-muted-foreground"
                              title="Cancel"
                              data-testid={`button-cancel-delete-${conv.id}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={e => startEdit(conv.id, conv.title, e)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Rename"
                              data-testid={`button-rename-${conv.id}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={e => handleDelete(conv.id, e)}
                              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                              title="Delete"
                              data-testid={`button-delete-conversation-${conv.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {isEditing && (
                      <div className="flex items-center gap-0.5">
                        <button
                          onMouseDown={e => { e.preventDefault(); confirmEdit(conv.id); }}
                          className="p-1 rounded hover:bg-green-500/10 text-green-500"
                          title="Save"
                          data-testid={`button-confirm-rename-${conv.id}`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onMouseDown={e => { e.preventDefault(); cancelEdit(); }}
                          className="p-1 rounded hover:bg-muted text-muted-foreground"
                          title="Cancel"
                          data-testid={`button-cancel-rename-${conv.id}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-hidden">
        {activeView.type === "tool" ? (
          <ToolsPanel
            initialTool={activeView.tool}
            onClose={() => setActiveView({ type: "conversation", id: selectedConversationId })}
          />
        ) : (
          <Home conversationId={selectedConversationId} />
        )}
      </div>
    </div>
  );
}
