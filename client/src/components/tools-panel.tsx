import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Calendar, CheckSquare, FileText, Plus, Trash2, X, ChevronLeft,
  ChevronRight, Flag, ChevronsLeft, ChevronsRight, Timer, Calculator,
  Play, Pause, RotateCcw, StopCircle,
} from "lucide-react";
import {
  useEvents, useCreateEvent, useDeleteEvent,
  useTasks, useCreateTask, useDeleteTask, useUpdateTask,
  useNotes, useCreateNote, useDeleteNote, useUpdateNote,
} from "@/hooks/use-tools";
import type { Event, Task, Note } from "@shared/schema";

type ToolView = "calendar" | "tasks" | "notes" | "timer" | "calculator";

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-500",
  medium: "text-yellow-500",
  low: "text-green-500",
};

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-red-500",
  medium: "bg-yellow-500",
  low: "bg-green-500",
};

const PRIORITY_BORDER: Record<string, string> = {
  high: "border-red-500/40 bg-red-500/5",
  medium: "border-yellow-500/40 bg-yellow-500/5",
  low: "border-green-500/40 bg-green-500/5",
};

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function PriorityFlag({ priority }: { priority: string }) {
  return <Flag className={cn("h-3 w-3 flex-shrink-0", PRIORITY_COLORS[priority] ?? "text-muted-foreground")} />;
}

// ── Event Form ───────────────────────────────────────────────────────────────
interface EventFormProps {
  defaultDate?: string;
  onSave: (data: { title: string; date: string; time?: string; description?: string; priority: string }) => void;
  onCancel: () => void;
  saving?: boolean;
}

function EventForm({ defaultDate = "", onSave, onCancel, saving }: EventFormProps) {
  const [form, setForm] = useState({ title: "", date: defaultDate, time: "", description: "", priority: "medium" });
  return (
    <div className="border border-border rounded-lg p-3 bg-background/80 space-y-2">
      <input
        placeholder="Event title*"
        value={form.title}
        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        className="w-full text-sm bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
        data-testid="input-event-title"
        autoFocus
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
            className={cn("text-xs font-mono px-2 py-0.5 rounded border transition-colors",
              form.priority === p ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50")}
            data-testid={`button-priority-${p}`}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="flex gap-2 pt-1">
        <Button size="sm" disabled={saving || !form.title.trim() || !form.date}
          onClick={() => onSave({ title: form.title.trim(), date: form.date, time: form.time || undefined, description: form.description || undefined, priority: form.priority })}
          className="h-7 text-xs flex-1" data-testid="button-save-event">
          {saving ? "Saving…" : "Save Event"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 text-xs" data-testid="button-cancel-event">Cancel</Button>
      </div>
    </div>
  );
}

// ── Calendar Tool ────────────────────────────────────────────────────────────
function CalendarTool() {
  const { data: events = [], isLoading } = useEvents();
  const { mutate: createEvent, isPending: creating } = useCreateEvent();
  const { mutate: deleteEvent } = useDeleteEvent();

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formDefaultDate, setFormDefaultDate] = useState("");

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };
  const prevYear = () => setYear(y => y - 1);
  const nextYear = () => setYear(y => y + 1);

  // Build the grid
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: { date: string | null; day: number; isCurrentMonth: boolean }[] = [];
  // Prev month trailing days
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const m2 = month === 0 ? 11 : month - 1;
    const y2 = month === 0 ? year - 1 : year;
    cells.push({ date: `${y2}-${String(m2 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, isCurrentMonth: false });
  }
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, isCurrentMonth: true });
  }
  // Next month leading days
  const remaining = 42 - cells.length; // always 6 rows
  for (let d = 1; d <= remaining; d++) {
    const m2 = month === 11 ? 0 : month + 1;
    const y2 = month === 11 ? year + 1 : year;
    cells.push({ date: `${y2}-${String(m2 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, isCurrentMonth: false });
  }

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Events indexed by date
  const eventsByDate: Record<string, Event[]> = {};
  for (const ev of events as Event[]) {
    if (!eventsByDate[ev.date]) eventsByDate[ev.date] = [];
    eventsByDate[ev.date].push(ev);
  }

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] ?? []) : [];

  const handleDayClick = (dateStr: string) => {
    setSelectedDate(prev => prev === dateStr ? null : dateStr);
    setShowForm(false);
  };

  const handleAddOnDay = (dateStr: string) => {
    setFormDefaultDate(dateStr);
    setShowForm(true);
    setSelectedDate(dateStr);
  };

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-base font-semibold text-foreground">CALENDAR</h2>
        <Button size="sm" onClick={() => { setFormDefaultDate(todayStr); setShowForm(v => !v); setSelectedDate(null); }} className="gap-1 h-7 text-xs" data-testid="button-add-event">
          <Plus className="h-3 w-3" /> Add Event
        </Button>
      </div>

      {/* Month Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button onClick={prevYear} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors" data-testid="button-prev-year">
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button onClick={prevMonth} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors" data-testid="button-prev-month">
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
        <span className="font-mono text-sm font-semibold text-foreground">
          {MONTH_NAMES[month]} {year}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={nextMonth} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors" data-testid="button-next-month">
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button onClick={nextYear} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors" data-testid="button-next-year">
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Add Event Form */}
      {showForm && (
        <EventForm
          defaultDate={formDefaultDate}
          saving={creating}
          onSave={(data) => createEvent(data, { onSuccess: () => setShowForm(false) })}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 gap-px">
        {DAY_NAMES.map(d => (
          <div key={d} className="text-center text-[10px] font-mono font-semibold text-muted-foreground py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading…</div>
      ) : (
        <div className="grid grid-cols-7 gap-px flex-1 overflow-hidden">
          {cells.map((cell, i) => {
            const eventsOnDay = cell.date ? (eventsByDate[cell.date] ?? []) : [];
            const isToday = cell.date === todayStr;
            const isSelected = cell.date === selectedDate;
            const hasEvents = eventsOnDay.length > 0;

            return (
              <div
                key={i}
                onClick={() => cell.date && handleDayClick(cell.date)}
                className={cn(
                  "relative min-h-[44px] rounded p-1 cursor-pointer transition-colors group",
                  cell.isCurrentMonth ? "hover:bg-accent/60" : "opacity-40 hover:opacity-60 hover:bg-accent/30",
                  isSelected && "bg-accent ring-1 ring-primary/40",
                  isToday && !isSelected && "bg-primary/10",
                )}
                data-testid={`cell-day-${cell.date}`}
              >
                {/* Day number */}
                <span className={cn(
                  "block text-center text-[11px] font-mono leading-none mb-0.5",
                  isToday ? "text-primary font-bold" : cell.isCurrentMonth ? "text-foreground" : "text-muted-foreground",
                )}>
                  {cell.day}
                </span>

                {/* Event dots */}
                {hasEvents && (
                  <div className="flex flex-wrap justify-center gap-0.5 mt-0.5">
                    {eventsOnDay.slice(0, 3).map((ev, j) => (
                      <div key={j} className={cn("h-1.5 w-1.5 rounded-full flex-shrink-0", PRIORITY_DOT[ev.priority ?? "medium"])} />
                    ))}
                    {eventsOnDay.length > 3 && (
                      <span className="text-[8px] text-muted-foreground font-mono">+{eventsOnDay.length - 3}</span>
                    )}
                  </div>
                )}

                {/* Quick add on hover */}
                {cell.isCurrentMonth && (
                  <button
                    onClick={e => { e.stopPropagation(); cell.date && handleAddOnDay(cell.date); }}
                    className="absolute bottom-0.5 right-0.5 opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-primary/20 text-muted-foreground hover:text-primary transition-all"
                    data-testid={`button-add-day-${cell.date}`}
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Selected day events panel */}
      {selectedDate && (
        <div className="border-t border-border pt-3 space-y-2 max-h-48 overflow-y-auto">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono font-semibold text-foreground">
              {new Date(selectedDate + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <button onClick={() => handleAddOnDay(selectedDate)} className="text-[10px] font-mono text-primary hover:underline" data-testid="button-add-on-selected">
              + event
            </button>
          </div>
          {selectedEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground font-mono">No events this day.</p>
          ) : (
            selectedEvents.map((ev: Event) => (
              <div key={ev.id} className={cn("group flex items-start gap-2 rounded-lg border p-2 transition-colors", PRIORITY_BORDER[ev.priority ?? "medium"])} data-testid={`card-event-${ev.id}`}>
                <PriorityFlag priority={ev.priority ?? "medium"} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-mono font-medium text-foreground">{ev.title}</p>
                  {ev.time && <p className="text-[10px] font-mono text-muted-foreground">{ev.time}</p>}
                  {ev.description && <p className="text-[10px] font-mono text-muted-foreground mt-0.5 line-clamp-1">{ev.description}</p>}
                </div>
                <button
                  onClick={() => deleteEvent(ev.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                  data-testid={`button-delete-event-${ev.id}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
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

  const pending = (tasks as Task[]).filter(t => !t.completed);
  const done = (tasks as Task[]).filter(t => t.completed);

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
            autoFocus
            className="w-full text-sm bg-transparent border-b border-border outline-none py-1 font-mono text-foreground placeholder:text-muted-foreground"
            data-testid="input-task-title"
          />
          <input
            type="date"
            value={form.dueDate}
            onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
            className="w-full text-xs bg-transparent border border-border rounded px-2 py-1 font-mono text-foreground outline-none"
            data-testid="input-task-due"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono">Priority:</span>
            {(["high", "medium", "low"] as const).map(p => (
              <button
                key={p}
                onClick={() => setForm(f => ({ ...f, priority: p }))}
                className={cn("text-xs font-mono px-2 py-0.5 rounded border transition-colors",
                  form.priority === p ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50")}
                data-testid={`button-task-priority-${p}`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={handleSubmit} disabled={creating} className="h-7 text-xs flex-1" data-testid="button-save-task">
              {creating ? "Saving…" : "Save Task"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs" data-testid="button-cancel-task">Cancel</Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading…</div>
      ) : tasks.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground font-mono text-center">
          No tasks yet.<br />Ask the AI or press Add Task.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-1">
          {pending.map((task: Task) => (
            <div key={task.id} className={cn("group flex items-center gap-2 rounded-lg border p-2.5 transition-colors", PRIORITY_BORDER[task.priority ?? "medium"])} data-testid={`card-task-${task.id}`}>
              <button
                onClick={() => updateTask({ id: task.id, completed: true })}
                className="h-4 w-4 rounded border border-border flex-shrink-0 hover:border-primary transition-colors"
                data-testid={`button-complete-task-${task.id}`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-mono text-foreground">{task.title}</p>
                {task.dueDate && <p className="text-xs font-mono text-muted-foreground">Due: {task.dueDate}</p>}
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
                <div key={task.id} className="group flex items-center gap-2 rounded-lg border border-border/30 p-2.5 opacity-50 hover:opacity-75 transition-opacity" data-testid={`card-task-done-${task.id}`}>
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

  const viewingNote = (notes as Note[]).find(n => n.id === viewingId);

  if (viewingNote) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 mb-4">
          <button onClick={() => { setViewingId(null); setEditingNote(null); }} className="p-1 rounded hover:bg-muted text-muted-foreground" data-testid="button-back-notes">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex-1 min-w-0">
            {editingNote ? (
              <input
                value={editingNote.title}
                onChange={e => setEditingNote(n => n ? { ...n, title: e.target.value } : n)}
                className="w-full font-mono text-sm font-semibold bg-transparent outline-none border-b border-primary text-foreground"
                data-testid="input-note-title-edit"
              />
            ) : (
              <span className="font-mono text-sm font-semibold text-foreground truncate block">{viewingNote.title}</span>
            )}
          </div>
          {editingNote ? (
            <Button size="sm" className="h-6 text-xs" onClick={() => { updateNote({ id: viewingNote.id, title: editingNote.title, content: editingNote.content }); setEditingNote(null); }} data-testid="button-save-note-edit">Save</Button>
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
            autoFocus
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
              {creating ? "Saving…" : "Save Note"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs" data-testid="button-cancel-note">Cancel</Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-muted-foreground font-mono">Loading…</div>
      ) : notes.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground font-mono text-center">
          No notes yet.<br />Ask the AI to save a note<br />or press Add Note.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2">
          {(notes as Note[]).map((note) => (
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

// ── Timer Tool ───────────────────────────────────────────────────────────────
function TimerTool() {
  const [mode, setMode] = useState<"countdown" | "stopwatch">("countdown");

  // Countdown
  const [cdHours, setCdHours] = useState(0);
  const [cdMinutes, setCdMinutes] = useState(5);
  const [cdSeconds, setCdSeconds] = useState(0);
  const [cdRemaining, setCdRemaining] = useState<number | null>(null);
  const [cdRunning, setCdRunning] = useState(false);
  const cdRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Stopwatch
  const [swElapsed, setSwElapsed] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [swLaps, setSwLaps] = useState<number[]>([]);
  const swRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fmtTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return h > 0
      ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Countdown logic
  const cdStart = () => {
    const total = cdHours * 3600 + cdMinutes * 60 + cdSeconds;
    if (total <= 0) return;
    const startVal = cdRemaining ?? total;
    setCdRemaining(startVal);
    setCdRunning(true);
    cdRef.current = setInterval(() => {
      setCdRemaining(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(cdRef.current!);
          setCdRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };
  const cdPause = () => { clearInterval(cdRef.current!); setCdRunning(false); };
  const cdReset = () => { clearInterval(cdRef.current!); setCdRunning(false); setCdRemaining(null); };

  // Stopwatch logic
  const swStart = () => {
    setSwRunning(true);
    swRef.current = setInterval(() => setSwElapsed(e => e + 1), 1000);
  };
  const swPause = () => { clearInterval(swRef.current!); setSwRunning(false); };
  const swReset = () => { clearInterval(swRef.current!); setSwRunning(false); setSwElapsed(0); setSwLaps([]); };
  const swLap = () => setSwLaps(prev => [...prev, swElapsed]);

  useEffect(() => () => { clearInterval(cdRef.current!); clearInterval(swRef.current!); }, []);

  const cdTotal = cdHours * 3600 + cdMinutes * 60 + cdSeconds;
  const cdDisplay = cdRemaining !== null ? cdRemaining : cdTotal;
  const cdProgress = cdTotal > 0 ? (cdDisplay / cdTotal) : 1;
  const cdDone = cdRemaining === 0;

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex gap-2">
        {(["countdown", "stopwatch"] as const).map(m => (
          <button key={m} onClick={() => setMode(m)}
            className={cn("flex-1 py-1.5 rounded-lg text-xs font-mono border transition-colors capitalize",
              mode === m ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50"
            )}>
            {m}
          </button>
        ))}
      </div>

      {mode === "countdown" ? (
        <div className="flex flex-col items-center gap-6 flex-1">
          {/* Ring */}
          <div className="relative w-40 h-40">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="8" className="text-border" />
              <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 44}`}
                strokeDashoffset={`${2 * Math.PI * 44 * (1 - cdProgress)}`}
                className={cn("transition-all duration-1000", cdDone ? "text-red-500" : "text-primary")}
                stroke="currentColor" strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={cn("text-3xl font-mono font-bold tabular-nums", cdDone && "text-red-500 animate-pulse")}>
                {fmtTime(cdDisplay)}
              </span>
              {cdDone && <span className="text-xs text-red-500 font-mono animate-pulse">DONE!</span>}
            </div>
          </div>

          {/* Input */}
          {!cdRunning && cdRemaining === null && (
            <div className="flex gap-2 items-center">
              {[{ val: cdHours, set: setCdHours, max: 23, label: "h" },
                { val: cdMinutes, set: setCdMinutes, max: 59, label: "m" },
                { val: cdSeconds, set: setCdSeconds, max: 59, label: "s" }].map(({ val, set, max, label }) => (
                <div key={label} className="flex flex-col items-center gap-0.5">
                  <input type="number" min={0} max={max} value={val}
                    onChange={e => set(Math.min(max, Math.max(0, Number(e.target.value))))}
                    className="w-14 text-center text-sm font-mono bg-background border border-border rounded px-1 py-1 outline-none focus:border-primary"
                    data-testid={`input-timer-${label}`}
                  />
                  <span className="text-[10px] text-muted-foreground font-mono">{label}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            {!cdRunning ? (
              <Button size="sm" onClick={cdStart} disabled={cdDone && cdRemaining === 0} className="gap-1 text-xs">
                <Play className="h-3 w-3" />{cdRemaining !== null && cdRemaining > 0 ? "Resume" : "Start"}
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={cdPause} className="gap-1 text-xs">
                <Pause className="h-3 w-3" /> Pause
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={cdReset} className="gap-1 text-xs">
              <RotateCcw className="h-3 w-3" /> Reset
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 flex-1">
          <div className="relative w-40 h-40">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="8" className="text-border" />
              <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 44}`}
                strokeDashoffset={`${2 * Math.PI * 44 * (1 - (swElapsed % 60) / 60)}`}
                className="text-primary transition-all duration-1000"
                stroke="currentColor" strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl font-mono font-bold tabular-nums">{fmtTime(swElapsed)}</span>
            </div>
          </div>

          <div className="flex gap-2">
            {!swRunning ? (
              <Button size="sm" onClick={swStart} className="gap-1 text-xs">
                <Play className="h-3 w-3" /> {swElapsed > 0 ? "Resume" : "Start"}
              </Button>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={swPause} className="gap-1 text-xs">
                  <Pause className="h-3 w-3" /> Pause
                </Button>
                <Button size="sm" variant="outline" onClick={swLap} className="gap-1 text-xs">
                  <StopCircle className="h-3 w-3" /> Lap
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={swReset} className="gap-1 text-xs">
              <RotateCcw className="h-3 w-3" /> Reset
            </Button>
          </div>

          {swLaps.length > 0 && (
            <div className="w-full max-w-xs space-y-1">
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Laps</p>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {swLaps.map((lap, i) => (
                  <div key={i} className="flex justify-between text-xs font-mono px-2 py-1 rounded bg-accent/30">
                    <span className="text-muted-foreground">Lap {i + 1}</span>
                    <span>{fmtTime(lap)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Graphing Calculator helpers ───────────────────────────────────────────────
const GRAPH_COLORS = ["#22d3ee","#f97316","#4ade80","#f472b6","#facc15","#a78bfa","#fb923c","#34d399"];

function safeGraphEval(expr: string, x: number): number {
  const t = expr
    .replace(/\^/g, "**")
    .replace(/\bpi\b/gi, String(Math.PI))
    .replace(/\be\b(?![a-zA-Z0-9_])/g, String(Math.E));
  const fn = new Function(
    "x","sin","cos","tan","asin","acos","atan","atan2",
    "sqrt","abs","log","log2","log10","exp","floor","ceil",
    "round","sign","min","max","pow","hypot",
    `"use strict"; return (${t});`
  );
  return fn(x,
    Math.sin,Math.cos,Math.tan,Math.asin,Math.acos,Math.atan,Math.atan2,
    Math.sqrt,Math.abs,Math.log,Math.log2,Math.log10,Math.exp,
    Math.floor,Math.ceil,Math.round,Math.sign,Math.min,Math.max,Math.pow,Math.hypot
  );
}

function graphNiceStep(range: number, divs = 8): number {
  const raw = range / divs;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(raw) || 1)));
  const norm = raw / mag;
  const nice = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  return nice * mag;
}

function fmtAxis(v: number): string {
  if (Math.abs(v) < 1e-9) return "0";
  const a = Math.abs(v);
  if (a >= 1e5 || (a < 0.001 && a > 0)) return v.toExponential(1);
  if (Number.isInteger(v)) return String(v);
  return parseFloat(v.toPrecision(3)).toString();
}

interface GEq { id: number; expr: string; color: string }

function GraphPanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [equations, setEquations] = useState<GEq[]>([
    { id: 0, expr: "sin(x)", color: GRAPH_COLORS[0] },
    { id: 1, expr: "x^2 / 4", color: GRAPH_COLORS[1] },
  ]);
  const [nextId, setNextId] = useState(2);
  const [center, setCenter] = useState<[number,number]>([0, 0]);
  const [ppu, setPpu] = useState(60);
  const dragRef = useRef<{ sx:number; sy:number; sc:[number,number] } | null>(null);
  const drawRef = useRef<(() => void) | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const cont = containerRef.current;
    if (!canvas || !cont) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const W = cont.clientWidth;
    const H = cont.clientHeight;
    if (W === 0 || H === 0) return;

    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const [cx0, cy0] = center;
    const toSX = (mx: number) => (mx - cx0) * ppu + W / 2;
    const toSY = (my: number) => -(my - cy0) * ppu + H / 2;
    const toMX = (sx: number) => (sx - W / 2) / ppu + cx0;
    const toMY = (sy: number) => -(sy - H / 2) / ppu + cy0;

    ctx.fillStyle = "#060c16";
    ctx.fillRect(0, 0, W, H);

    const xRange = W / ppu, yRange = H / ppu;
    const xStep = graphNiceStep(xRange);
    const yStep = graphNiceStep(yRange);

    const axisScreenX = Math.min(Math.max(toSX(0), 0), W);
    const axisScreenY = Math.min(Math.max(toSY(0), 0), H);

    const xMin = toMX(0), xMax = toMX(W);
    const yMin = toMY(H), yMax = toMY(0);

    // Grid lines
    ctx.strokeStyle = "#0e1e2f";
    ctx.lineWidth = 1;
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax + xStep * 0.01; x += xStep) {
      const sx = toSX(x);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
    }
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax + yStep * 0.01; y += yStep) {
      const sy = toSY(y);
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = "#1b3a5c";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, axisScreenY); ctx.lineTo(W, axisScreenY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(axisScreenX, 0); ctx.lineTo(axisScreenX, H); ctx.stroke();

    // Tick labels
    ctx.font = "9px monospace";
    ctx.fillStyle = "#335577";
    const lblY = Math.min(axisScreenY + 13, H - 4);
    const lblX = Math.max(axisScreenX - 5, 28);
    ctx.textAlign = "center";
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      if (Math.abs(x) < xStep * 0.01) continue;
      ctx.fillText(fmtAxis(x), toSX(x), lblY);
    }
    ctx.textAlign = "right";
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      if (Math.abs(y) < yStep * 0.01) continue;
      ctx.fillText(fmtAxis(y), lblX, toSY(y) + 3);
    }
    ctx.textAlign = "right";
    ctx.fillText("0", axisScreenX - 4, axisScreenY + 12);

    // Function curves
    const SAMPLES = 900;
    const jumpThresh = yRange * 2;
    for (const eq of equations) {
      if (!eq.expr.trim()) continue;
      ctx.strokeStyle = eq.color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      let penDown = false;
      let prevMY: number | null = null;

      for (let i = 0; i <= SAMPLES; i++) {
        const sx = (i / SAMPLES) * W;
        const mx = toMX(sx);
        let my: number;
        try { my = safeGraphEval(eq.expr, mx); } catch { penDown = false; prevMY = null; continue; }
        if (!isFinite(my) || isNaN(my)) { penDown = false; prevMY = null; continue; }
        if (prevMY !== null && Math.abs(my - prevMY) > jumpThresh) { penDown = false; }
        const sy = toSY(my);
        if (!penDown) { ctx.moveTo(sx, sy); penDown = true; }
        else { ctx.lineTo(sx, sy); }
        prevMY = my;
      }
      ctx.stroke();
    }
  }, [center, ppu, equations]);

  useEffect(() => { drawRef.current = draw; }, [draw]);

  useEffect(() => {
    const cont = containerRef.current;
    if (!cont) return;
    const ro = new ResizeObserver(() => drawRef.current?.());
    ro.observe(cont);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { draw(); }, [draw]);

  const onMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { sx: e.clientX, sy: e.clientY, sc: [center[0], center[1]] };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.sx) / ppu;
    const dy = (e.clientY - dragRef.current.sy) / ppu;
    setCenter([dragRef.current.sc[0] - dx, dragRef.current.sc[1] + dy]);
  };
  const onMouseUp = () => { dragRef.current = null; };
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
    setPpu(p => Math.min(1200, Math.max(4, p * factor)));
  }, []);

  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      {/* Canvas */}
      <div
        ref={containerRef}
        className="rounded-lg overflow-hidden relative cursor-crosshair select-none border border-border/40"
        style={{ flex: "1 1 0", minHeight: 200 }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onWheel={onWheel}
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        <div className="absolute top-2 right-2 flex flex-col gap-1">
          {[
            { label: "+", action: () => setPpu(p => Math.min(1200, p * 1.4)) },
            { label: "−", action: () => setPpu(p => Math.max(4, p / 1.4)) },
            { label: "⌂", action: () => { setCenter([0,0]); setPpu(60); } },
          ].map(({ label, action }) => (
            <button key={label} onClick={action}
              className="w-6 h-6 flex items-center justify-center rounded bg-black/70 border border-border/60 text-muted-foreground hover:text-foreground text-xs font-mono transition-colors">
              {label}
            </button>
          ))}
        </div>
        <div className="absolute bottom-1.5 left-2 text-[9px] font-mono text-muted-foreground/40 pointer-events-none select-none">
          scroll = zoom · drag = pan
        </div>
      </div>

      {/* Equation list */}
      <div className="space-y-1.5 flex-shrink-0">
        {equations.map((eq, i) => (
          <div key={eq.id} className="flex items-center gap-1.5">
            <div className="w-2 h-[18px] rounded-sm flex-shrink-0" style={{ background: eq.color }} />
            <span className="text-[11px] font-mono text-muted-foreground flex-shrink-0 select-none">y =</span>
            <input
              value={eq.expr}
              onChange={e => setEquations(eqs => eqs.map((q, j) => j === i ? { ...q, expr: e.target.value } : q))}
              className="flex-1 text-xs font-mono bg-transparent border-b border-border outline-none text-foreground py-0.5 focus:border-primary transition-colors"
              placeholder="sin(x), x^2, cos(x)…"
              spellCheck={false}
              data-testid={`input-graph-eq-${eq.id}`}
            />
            {equations.length > 1 && (
              <button onClick={() => setEquations(eqs => eqs.filter((_, j) => j !== i))}
                className="text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                data-testid={`button-remove-eq-${eq.id}`}>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
        <button
          onClick={() => {
            setEquations(eqs => [...eqs, { id: nextId, expr: "", color: GRAPH_COLORS[nextId % GRAPH_COLORS.length] }]);
            setNextId(n => n + 1);
          }}
          className="text-[11px] font-mono text-primary hover:underline"
          data-testid="button-add-equation">
          + Add function
        </button>
      </div>
    </div>
  );
}

function BasicCalcPanel() {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  const [justEvaluated, setJustEvaluated] = useState(false);

  const handleKey = useCallback((key: string) => {
    if (key === "C") { setDisplay("0"); setExpression(""); setJustEvaluated(false); return; }
    if (key === "⌫") {
      setDisplay(prev => prev.length > 1 ? prev.slice(0, -1) : "0");
      if (justEvaluated) { setExpression(""); setJustEvaluated(false); }
      return;
    }
    if (key === "=") {
      try {
        const expr = expression + display;
        const result = String(Function(`"use strict"; return (${expr.replace(/×/g,"*").replace(/÷/,"/")})`)());
        setHistory(h => [{ expr, result }, ...h].slice(0, 10));
        setExpression(""); setDisplay(result); setJustEvaluated(true);
      } catch { setDisplay("Error"); setExpression(""); setJustEvaluated(true); }
      return;
    }
    if (["+","-","×","÷"].includes(key)) {
      setExpression(prev => prev + display + key); setDisplay("0"); setJustEvaluated(false); return;
    }
    if (key === ".") {
      if (justEvaluated) { setDisplay("0."); setExpression(""); setJustEvaluated(false); return; }
      if (!display.includes(".")) setDisplay(d => d + ".");
      return;
    }
    if (key === "+/-") { setDisplay(d => d.startsWith("-") ? d.slice(1) : d === "0" ? "0" : "-" + d); return; }
    if (key === "%") { setDisplay(d => String(parseFloat(d) / 100)); return; }
    if (justEvaluated) { setDisplay(key); setExpression(""); setJustEvaluated(false); return; }
    setDisplay(prev => prev === "0" ? key : prev + key);
  }, [display, expression, justEvaluated]);

  const KEYS = [["C","+/-","%","÷"],["7","8","9","×"],["4","5","6","-"],["1","2","3","+"],[" ","0",".",  "⌫","="]];
  const isOp  = (k: string) => ["÷","×","-","+","="].includes(k);
  const isGray = (k: string) => ["C","+/-","%","⌫"].includes(k);

  return (
    <div className="flex flex-col gap-3 max-w-xs mx-auto w-full">
      <div className="bg-black border border-border rounded-xl p-4 text-right">
        <div className="text-xs text-muted-foreground font-mono h-4 truncate">{expression}</div>
        <div className="text-3xl font-mono font-bold text-foreground truncate tabular-nums" data-testid="calculator-display">{display}</div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[["C","+/-","%","÷"],["7","8","9","×"],["4","5","6","-"],["1","2","3","+"],["0",".","⌫","="]].flat().map((key, i) => (
          <button key={i} onClick={() => handleKey(key)}
            className={cn("rounded-xl py-3 text-base font-mono font-semibold transition-all active:scale-95",
              isOp(key) ? "bg-primary text-primary-foreground hover:bg-primary/90" :
              isGray(key) ? "bg-accent text-foreground hover:bg-accent/80" :
              "bg-background border border-border text-foreground hover:bg-accent/50")}
            data-testid={`button-calc-${key}`}>{key}</button>
        ))}
      </div>
      {history.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">History</p>
            <button onClick={() => setHistory([])} className="text-[10px] font-mono text-muted-foreground hover:text-foreground">Clear</button>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-0.5">
            {history.map((h, i) => (
              <div key={i} className="flex justify-between items-center text-xs font-mono px-2 py-1 rounded bg-accent/30 cursor-pointer hover:bg-accent/60"
                onClick={() => { setDisplay(h.result); setExpression(""); setJustEvaluated(true); }}>
                <span className="text-muted-foreground truncate">{h.expr}</span>
                <span className="ml-2 font-semibold">{h.result}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Calculator Tool (Graph + Calc tabs) ───────────────────────────────────────
function CalculatorTool() {
  const [tab, setTab] = useState<"graph" | "calc">("graph");
  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      <div className="flex gap-1 flex-shrink-0">
        {(["graph","calc"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={cn("flex-1 py-1.5 rounded-lg text-xs font-mono border transition-colors capitalize",
              tab === t ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50")}
            data-testid={`button-calc-tab-${t}`}>
            {t === "graph" ? "📈 Grapher" : "🔢 Calculator"}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === "graph" ? <GraphPanel /> : <BasicCalcPanel />}
      </div>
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
  { id: "timer" as ToolView, label: "Timer", Icon: Timer },
  { id: "calculator" as ToolView, label: "Calculator", Icon: Calculator },
];

export function ToolsPanel({ onClose, initialTool = "calendar" }: ToolsPanelProps) {
  const [activeTool, setActiveTool] = useState<ToolView>(initialTool);

  return (
    <div className="flex h-full w-full bg-background">
      {/* Tools Sidebar */}
      <div className="w-44 border-r border-border bg-background/50 flex flex-col gap-1 p-2">
        <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest px-2 pt-1 pb-2">Tools</p>
        {TOOLS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTool(id)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-mono transition-colors text-left",
              activeTool === id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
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
      <div className="flex-1 overflow-y-auto p-5 flex flex-col">
        {activeTool === "calendar" && <CalendarTool />}
        {activeTool === "tasks" && <TasksTool />}
        {activeTool === "notes" && <NotesTool />}
        {activeTool === "timer" && <TimerTool />}
        {activeTool === "calculator" && <CalculatorTool />}
      </div>
    </div>
  );
}
