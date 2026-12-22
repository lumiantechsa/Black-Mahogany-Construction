"use client";
import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { today } from "@/lib/engines/sourcing";
import { EmployeeAvatar, PriorityBadge } from "@/components/shared";
import { cn, fmtDate } from "@/lib/utils";

export function TaskBoard({ tasks }: { tasks: Task[] }) {
  const move = useApp((s) => s.setTaskStatus), sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));
  return <DndContext id="tasks" sensors={sensors} onDragEnd={(e: DragEndEvent) => { if (e.over) move(String(e.active.id), e.over.id as TaskStatus); }}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="task-board">{TASK_STATUSES.map((st) => <Column key={st} st={st} tasks={tasks.filter((t) => t.status === st).sort((a, b) => a.due.localeCompare(b.due))} />)}</div></DndContext>;
}
function Column({ st, tasks }: { st: TaskStatus; tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: st });
  return <div ref={setNodeRef} className={cn("min-h-40 rounded-lg border border-border bg-slate-50 p-2", isOver && "border-accent-brand bg-accent-brand/5")}><p className="mb-2 flex justify-between px-1 text-xs font-semibold text-slate-600"><span>{st}</span><span className="tabular">{tasks.length}</span></p><div className="max-h-[60vh] space-y-2 overflow-y-auto scrollbar-thin">{tasks.map((t) => <TaskCard key={t.id} t={t} />)}</div></div>;
}
function TaskCard({ t }: { t: Task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: t.id }), late = t.status !== "Done" && t.due < today();
  return <div ref={setNodeRef} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)` } : undefined} className={cn("relative flex gap-1 rounded-md border border-border bg-surface p-2.5 shadow-xs", isDragging && "z-20 opacity-90 shadow-lg")}><button {...listeners} {...attributes} className="cursor-grab touch-none self-start text-slate-300 hover:text-slate-500" aria-label={`Move ${t.title}`}><GripVertical className="size-4" /></button><button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => openModal("task", t.id)}><p className={cn("text-sm font-medium", t.status === "Done" && "text-muted line-through")}>{t.title}</p><div className="mt-2 flex items-center gap-1.5"><PriorityBadge priority={t.priority} /><span className={cn("text-[11px]", late ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.due)}</span><EmployeeAvatar id={t.assigneeId} size="xs" className="ml-auto" /></div></button></div>;
}
