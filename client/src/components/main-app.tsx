import { useState } from "react";
import { useConversations, useCreateConversation, useDeleteConversation } from "@/hooks/use-messages";
import { Button } from "@/components/ui/button";
import { Plus, MessageSquare, Trash2 } from "lucide-react";
import { SettingsDialog } from "@/components/settings-dialog";
import Home from "@/pages/home";

export default function MainApp() {
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);
  const { data: conversations = [], isLoading } = useConversations();
  const { mutate: createConversation } = useCreateConversation();
  const { mutate: deleteConversation } = useDeleteConversation();

  const handleNewChat = () => {
    const title = `Chat ${new Date().toLocaleString()}`;
    createConversation(title, {
      onSuccess: (conversation) => {
        setSelectedConversationId(conversation.id);
      },
    });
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
            <div className="p-4 text-xs text-muted-foreground">Loading conversations...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground text-center">
              No conversations yet. Start a new chat!
            </div>
          ) : (
            <div className="space-y-2 p-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className="group flex items-center gap-2 rounded-lg p-2 hover:bg-accent/50 cursor-pointer transition-colors"
                  onClick={() => setSelectedConversationId(conv.id)}
                  data-testid={`button-conversation-${conv.id}`}
                >
                  <MessageSquare className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div 
                    className={`flex-1 min-w-0 text-sm ${selectedConversationId === conv.id ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
                  >
                    <p className="truncate">{conv.title}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation(conv.id);
                      if (selectedConversationId === conv.id) {
                        setSelectedConversationId(null);
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/10 rounded transition-all"
                    data-testid={`button-delete-conversation-${conv.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </button>
                </div>
              ))}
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
