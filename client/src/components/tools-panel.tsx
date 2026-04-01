import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Calendar, CheckSquare, FileText, Plus, Trash2, X, ChevronLeft, Flag,
} from "lucide-react";
import {
  useEvents, useCreateEvent, useDeleteEvent, useUpdateEvent,
  useTasks, useCreateTask, useDeleteTask, useUpdateTask,
  useNotes, useCreateNote, useDeleteNote, useUpdateNote,
} from "@/hooks/use-tools";
import type { Event, Task, Note } from "@shared/schema";

type ToolView = "calendar" | "tasks" | "notes";

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-500",
  medium: "text-yellow-500",
  low: "text-green-500",
};

const PRIORITY_BG: Record<string, string> = {
  high: "border-red-500/30 bg-red-500/5",
  medium: "border-yellow-500/30 bg-yellow-500/5",
  low: "border-green-500/30 bg-green-500/5",
};

function PriorityFlag({ priority }: { priority: string }) {
  return <Flag className={cn("h-3 w-3 flex-shrink-0", PRIORITY_COLORS[priority] ?? "text-muted-foreground")} />;
}

// ── Calendar Tool ────────────────────────────────────────────────────────────
function CalendarTool() {
  const { data: events = [], isLoading } = useEvents();
  const { mutate: createEvent, isPending: creating } = useCreateEvent();
  const { mutate: deleteEvent } = useDeleteEvent();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", date: "", time: "", description: "", priority: "medium" });

  const handleSubmit = () => {
    if (!form.title.trim() || !form.date) return;
    createEvent(
      { title: form.title.trim(), date: form.date, time: form.time || undefined, description: form.description || undefined, priority: form.priority },
      { onSuccess: () => { setForm({ title: "", date: "", time: "", description: "", priority: "medium" }); setShowForm(false); } }
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-base font-semibold text-foreground">CALENDAR</h2>
        <Button size="sm" onClick={() => setShowForm(v => !v)} className="gap-1 h-7 text-xs" data-testid="button-add-event">
          <Plus className="h-3 w-3" /> Add Event
        </Button>
      </div>

      {showForm && (
        <div className="mb-4 border border-border rounded-lg p-3 bg-background/80 space-y-2">
          <input
            placeholder="Event title*"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            className="w-full text-sm bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
            data-testid="input-event-title"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className="flex-1 text-xs bg-transparent border border-border rounded px-2 py-1 font-mono text-foreground outline-none"
              data-testid="input-event-date"
            />
            <input
              type="time"
              value={form.time}
              onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
              className="flex-1 text-xs bg-transparent border border-border rounded px-2 py-1 font-mono text-foreground outline-none"
              data-testid="input-event-time"
            />
          </div>
          <input
            placeholder="Description (optional)"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            className="w-full text-xs bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
            data-testid="input-event-description"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono">Priority:</span>
            {(["high", "medium", "low"] as const).map(p => (
              <button
                key={p}
                onClick={() => setForm(f => ({ ...f, priority: p }))}
                className={cn("text-xs font-mono px-2 py-0.5 rounded border transition-colors", form.priority === p ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50")}
                data-testid={`button-priority-${p}`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={handleSubmit} disabled={creating} className="h-7 text-xs flex-1" data-testid="button-save-event">
              {creating ? "Saving..." : "Save Event"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs" data-testid="button-cancel-event">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading...</div>
      ) : events.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground font-mono text-center">
          No events yet.<br />Ask the AI to schedule something<br />or press Add Event.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2">
          {events.map((ev: Event) => (
            <div
              key={ev.id}
              className={cn("group flex items-start gap-2 rounded-lg border p-3 transition-colors", PRIORITY_BG[ev.priority ?? "medium"])}
              data-testid={`card-event-${ev.id}`}
            >
              <PriorityFlag priority={ev.priority ?? "medium"} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-mono font-medium text-foreground truncate">{ev.title}</p>
                <p className="text-xs font-mono text-muted-foreground">
                  {ev.date}{ev.time ? " · " + ev.time : ""}
                </p>
                {ev.description && (
                  <p className="text-xs font-mono text-muted-foreground mt-0.5 line-clamp-2">{ev.description}</p>
                )}
              </div>
              <button
                onClick={() => deleteEvent(ev.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                data-testid={`button-delete-event-${ev.id}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tasks Tool ───────────────────────────────────────────────────────────────
function TasksTool() {
  const { data: tasks = [], isLoading } = useTasks();
  const { mutate: createTask, isPending: creating } = useCreateTask();
  const { mutate: deleteTask } = useDeleteTask();
  const { mutate: updateTask } = useUpdateTask();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", dueDate: "", priority: "medium" });

  const handleSubmit = () => {
    if (!form.title.trim()) return;
    createTask(
      { title: form.title.trim(), dueDate: form.dueDate || undefined, priority: form.priority },
      { onSuccess: () => { setForm({ title: "", dueDate: "", priority: "medium" }); setShowForm(false); } }
    );
  };

  const pending = tasks.filter((t: Task) => !t.completed);
  const done = tasks.filter((t: Task) => t.completed);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-base font-semibold text-foreground">TASKS</h2>
        <Button size="sm" onClick={() => setShowForm(v => !v)} className="gap-1 h-7 text-xs" data-testid="button-add-task">
          <Plus className="h-3 w-3" /> Add Task
        </Button>
      </div>

      {showForm && (
        <div className="mb-4 border border-border rounded-lg p-3 bg-background/80 space-y-2">
          <input
            placeholder="Task title*"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            onKeyDown={e => { if (e.key === "Enter") handleSubmit(); }}
            className="w-full text-sm bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
            data-testid="input-task-title"
          />
          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={form.dueDate}
              onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
              className="flex-1 text-xs bg-transparent border border-border rounded px-2 py-1 font-mono text-foreground outline-none"
              data-testid="input-task-due"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono">Priority:</span>
            {(["high", "medium", "low"] as const).map(p => (
              <button
                key={p}
                onClick={() => setForm(f => ({ ...f, priority: p }))}
                className={cn("text-xs font-mono px-2 py-0.5 rounded border transition-colors", form.priority === p ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50")}
                data-testid={`button-task-priority-${p}`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={handleSubmit} disabled={creating} className="h-7 text-xs flex-1" data-testid="button-save-task">
              {creating ? "Saving..." : "Save Task"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs" data-testid="button-cancel-task">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading...</div>
      ) : tasks.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground font-mono text-center">
          No tasks yet.<br />Ask the AI to add a task<br />or press Add Task.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-1">
          {pending.map((task: Task) => (
            <div
              key={task.id}
              className={cn("group flex items-start gap-2 rounded-lg border p-2.5 transition-colors", PRIORITY_BG[task.priority ?? "medium"])}
              data-testid={`card-task-${task.id}`}
            >
              <button
                onClick={() => updateTask({ id: task.id, completed: true })}
                className="mt-0.5 h-4 w-4 rounded border border-border flex-shrink-0 hover:border-primary transition-colors"
                title="Mark complete"
                data-testid={`button-complete-task-${task.id}`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-mono text-foreground">{task.title}</p>
                {task.dueDate && (
                  <p className="text-xs font-mono text-muted-foreground">Due: {task.dueDate}</p>
                )}
              </div>
              <PriorityFlag priority={task.priority ?? "medium"} />
              <button
                onClick={() => deleteTask(task.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                data-testid={`button-delete-task-${task.id}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {done.length > 0 && (
            <>
              <p className="text-xs font-mono text-muted-foreground pt-2 pb-1">Completed</p>
              {done.map((task: Task) => (
                <div
                  key={task.id}
                  className="group flex items-center gap-2 rounded-lg border border-border/30 p-2.5 opacity-50 hover:opacity-75 transition-opacity"
                  data-testid={`card-task-done-${task.id}`}
                >
                  <button
                    onClick={() => updateTask({ id: task.id, completed: false })}
                    className="h-4 w-4 rounded border border-border flex-shrink-0 bg-primary/20 flex items-center justify-center"
                    data-testid={`button-uncomplete-task-${task.id}`}
                  >
                    <X className="h-2.5 w-2.5 text-primary" />
                  </button>
                  <span className="flex-1 text-sm font-mono text-muted-foreground line-through">{task.title}</span>
                  <button
                    onClick={() => deleteTask(task.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                    data-testid={`button-delete-done-task-${task.id}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Notes Tool ───────────────────────────────────────────────────────────────
function NotesTool() {
  const { data: notes = [], isLoading } = useNotes();
  const { mutate: createNote, isPending: creating } = useCreateNote();
  const { mutate: deleteNote } = useDeleteNote();
  const { mutate: updateNote } = useUpdateNote();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", content: "" });
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const handleSubmit = () => {
    if (!form.title.trim() || !form.content.trim()) return;
    createNote(
      { title: form.title.trim(), content: form.content.trim() },
      { onSuccess: () => { setForm({ title: "", content: "" }); setShowForm(false); } }
    );
  };

  const viewingNote = notes.find((n: Note) => n.id === viewingId);

  if (viewingNote) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => { setViewingId(null); setEditingNote(null); }}
            className="p-1 rounded hover:bg-muted text-muted-foreground"
            data-testid="button-back-notes"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="font-mono text-sm font-semibold text-foreground truncate flex-1">
            {editingNote ? (
              <input
                value={editingNote.title}
                onChange={e => setEditingNote(n => n ? { ...n, title: e.target.value } : n)}
                className="w-full bg-transparent outline-none border-b border-primary"
                data-testid="input-note-title-edit"
              />
            ) : viewingNote.title}
          </h2>
          {editingNote ? (
            <Button size="sm" className="h-6 text-xs" onClick={() => {
              updateNote({ id: viewingNote.id, title: editingNote.title, content: editingNote.content });
              setEditingNote(null);
            }} data-testid="button-save-note-edit">Save</Button>
          ) : (
            <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setEditingNote({ ...viewingNote })} data-testid="button-edit-note">Edit</Button>
          )}
        </div>
        {editingNote ? (
          <textarea
            value={editingNote.content}
            onChange={e => setEditingNote(n => n ? { ...n, content: e.target.value } : n)}
            className="flex-1 w-full bg-transparent border border-border rounded p-3 font-mono text-sm text-foreground outline-none resize-none"
            data-testid="textarea-note-edit"
          />
        ) : (
          <div className="flex-1 overflow-y-auto font-mono text-sm text-foreground whitespace-pre-wrap leading-relaxed">
            {viewingNote.content}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-base font-semibold text-foreground">NOTES</h2>
        <Button size="sm" onClick={() => setShowForm(v => !v)} className="gap-1 h-7 text-xs" data-testid="button-add-note">
          <Plus className="h-3 w-3" /> Add Note
        </Button>
      </div>

      {showForm && (
        <div className="mb-4 border border-border rounded-lg p-3 bg-background/80 space-y-2">
          <input
            placeholder="Note title*"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            className="w-full text-sm bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
            data-testid="input-note-title"
          />
          <textarea
            placeholder="Note content*"
            value={form.content}
            onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
            rows={4}
            className="w-full text-sm bg-transparent border border-border rounded p-2 outline-none font-mono text-foreground placeholder:text-muted-foreground resize-none"
            data-testid="textarea-note-content"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSubmit} disabled={creating} className="h-7 text-xs flex-1" data-testid="button-save-note">
              {creating ? "Saving..." : "Save Note"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs" data-testid="button-cancel-note">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading...</div>
      ) : notes.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground font-mono text-center">
          No notes yet.<br />Ask the AI to save a note<br />or press Add Note.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2">
          {notes.map((note: Note) => (
            <div
              key={note.id}
              onClick={() => setViewingId(note.id)}
              className="group flex items-start gap-2 rounded-lg border border-border/50 p-3 cursor-pointer hover:border-border transition-colors bg-background/40 hover:bg-background/80"
              data-testid={`card-note-${note.id}`}
            >
              <FileText className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-mono font-medium text-foreground truncate">{note.title}</p>
                <p className="text-xs font-mono text-muted-foreground line-clamp-2 mt-0.5">{note.content}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); deleteNote(note.id); }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                data-testid={`button-delete-note-${note.id}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main ToolsPanel ──────────────────────────────────────────────────────────
interface ToolsPanelProps {
  onClose: () => void;
  initialTool?: ToolView;
}

const TOOLS = [
  { id: "calendar" as ToolView, label: "Calendar", Icon: Calendar },
  { id: "tasks" as ToolView, label: "Tasks", Icon: CheckSquare },
  { id: "notes" as ToolView, label: "Notes", Icon: FileText },
];

export function ToolsPanel({ onClose, initialTool = "calendar" }: ToolsPanelProps) {
  const [activeTool, setActiveTool] = useState<ToolView>(initialTool);

  return (
    <div className="flex h-full w-full bg-background">
      {/* Tools Sidebar */}
      <div className="w-48 border-r border-border bg-background/50 flex flex-col gap-1 p-2">
        <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest px-2 pt-1 pb-2">
          Tools
        </p>
        {TOOLS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTool(id)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-mono transition-colors text-left",
              activeTool === id
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
            data-testid={`button-tool-${id}`}
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {label}
          </button>
        ))}

        <div className="mt-auto">
          <button
            onClick={onClose}
            className="flex items-center gap-2 w-full rounded-lg px-3 py-2 text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
            data-testid="button-close-tools"
          >
            <X className="h-3.5 w-3.5" /> Close Tools
          </button>
        </div>
      </div>

      {/* Tool Content */}
      <div className="flex-1 overflow-hidden p-6">
        {activeTool === "calendar" && <CalendarTool />}
        {activeTool === "tasks" && <TasksTool />}
        {activeTool === "notes" && <NotesTool />}
      </div>
    </div>
  );
}
