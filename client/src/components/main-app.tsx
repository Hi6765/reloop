import { useState, useRef, useEffect } from "react";
import { useConversations, useCreateConversation, useDeleteConversation, useRenameConversation } from "@/hooks/use-messages";
import { Button } from "@/components/ui/button";
import { Plus, MessageSquare, Trash2, Pencil, Check, X } from "lucide-react";
import { SettingsDialog } from "@/components/settings-dialog";
import Home from "@/pages/home";
import { cn } from "@/lib/utils";

export default function MainApp() {
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const { data: conversations = [], isLoading } = useConversations();
  const { mutate: createConversation } = useCreateConversation();
  const { mutate: deleteConversation } = useDeleteConversation();
  const { mutate: renameConversation } = useRenameConversation();

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId !== null) inputRef.current?.focus();
  }, [editingId]);

  const handleNewChat = () => {
    const title = `New Chat`;
    createConversation(title, {
      onSuccess: (conversation) => {
        setSelectedConversationId(conversation.id);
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
      if (selectedConversationId === id) setSelectedConversationId(null);
      setDeletingId(null);
    } else {
      setDeletingId(id);
      setEditingId(null);
    }
  };

  return (
    <div className="flex h-screen w-full bg-background">
      {/* Sidebar */}
      <div className="w-64 border-r border-border bg-background/50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border space-y-2">
          <Button
            onClick={handleNewChat}
            className="w-full gap-2"
            data-testid="button-new-chat"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </Button>
          <SettingsDialog />
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-xs text-muted-foreground">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground text-center">
              No conversations yet. Start a new chat!
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {conversations.map((conv) => {
                const isSelected = selectedConversationId === conv.id;
                const isEditing = editingId === conv.id;
                const isDeleting = deletingId === conv.id;

                return (
                  <div
                    key={conv.id}
                    onClick={() => {
                      if (!isEditing) {
                        setSelectedConversationId(conv.id);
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

                    {/* Title or inline edit input */}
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

                    {/* Action buttons — shown on hover or active state */}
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

                    {/* Confirm / cancel for rename */}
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
      <div className="flex-1 overflow-hidden">
        <Home conversationId={selectedConversationId} />
      </div>
    </div>
  );
}
