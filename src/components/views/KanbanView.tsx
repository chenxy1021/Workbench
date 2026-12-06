"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  CheckSquare,
  Plus,
  Trash2,
  GripVertical,
  Clock,
  Timer,
} from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Automation,
  DetailItem,
  NewTaskInput,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/types/workbench";
import {
  formatFocusDuration,
  startFocus,
  useFocusTimer,
} from "@/lib/hooks/useFocusTimer";

interface KanbanViewProps {
  tasks: Task[];
  automations?: Automation[];
  projects?: Project[];
  onAddTask: (data: NewTaskInput) => void;
  onUpdateTask: (data: Partial<Task> & { id: number }) => void;
  onDeleteTask: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
}

const COLUMNS: { id: TaskStatus; label: string; accent: string }[] = [
  { id: "todo", label: "待办事项", accent: "bg-blue-500" },
  { id: "in_progress", label: "进行中", accent: "bg-amber-500" },
  { id: "done", label: "已完成", accent: "bg-emerald-500" },
];

function dueLabel(task: Task): { text: string; tone: string } | null {
  if (!task.due_date || task.status === "done") return null;
  const due = new Date(`${task.due_date.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const days = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { text: `已逾期 ${Math.abs(days)} 天`, tone: "text-red-400" };
  if (days === 0) return { text: "今天到期", tone: "text-amber-400" };
  if (days <= 3) return { text: `${days} 天后到期`, tone: "text-amber-300" };
  return { text: `截止 ${task.due_date.slice(0, 10)}`, tone: "text-fg-subtle" };
}

function SortableTaskCard({
  task,
  projectName,
  focusTaskId,
  onStartFocus,
  onDelete,
  onOpenDetail,
}: {
  task: Task;
  projectName?: string;
  focusTaskId: number | null;
  onStartFocus: (task: Task) => void;
  onDelete: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { status: task.status, taskId: task.id },
  });

  const due = dueLabel(task);

  const priorityBadge = (p: TaskPriority) => {
    switch (p) {
      case "urgent":
        return "bg-red-500/20 text-red-300 border-red-500/30";
      case "high":
        return "bg-amber-500/20 text-amber-300 border-amber-500/30";
      case "low":
        return "bg-gray-500/20 text-gray-300 border-gray-500/30";
      default:
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
    }
  };
  const priorityLabel = (p: TaskPriority) =>
    p === "urgent" ? "紧急" : p === "high" ? "高优先级" : p === "low" ? "低" : "普通";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "opacity-70 z-20 relative" : ""}
    >
      <div
        onClick={() => onOpenDetail?.({ kind: "task", item: task })}
        className={`p-4 rounded-2xl bg-surface-1 hover:bg-surface-2 border transition-all space-y-2.5 group shadow-sm cursor-pointer ${
          due?.tone === "text-red-400"
            ? "border-red-500/35 hover:border-red-500/50 bg-red-500/5"
            : "border-line-subtle hover:border-line"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-xs font-semibold text-fg-strong leading-relaxed">{task.title}</h4>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={(event) => {
                event.stopPropagation();
                onDelete(task.id);
              }}
              title="删除任务"
              className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-md transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              {...attributes}
              {...listeners}
              onClick={(event) => event.stopPropagation()}
              title="拖动到其它列"
              className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-fg hover:bg-surface-3 rounded-md cursor-grab active:cursor-grabbing transition-all"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {task.description && (
          <p className="text-[11px] text-fg-muted leading-normal line-clamp-3">
            {task.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {projectName && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted border border-line-subtle truncate max-w-[9rem]">
              {projectName}
            </span>
          )}
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${priorityBadge(task.priority)}`}
          >
            {priorityLabel(task.priority)}
          </span>
          {due && (
            <span className={`text-[10px] inline-flex items-center gap-1 ${due.tone}`}>
              <Clock className="w-3 h-3" />
              {due.text}
            </span>
          )}
          {task.tags &&
            task.tags.split(",").map((tag: string) => (
              <span
                key={tag}
                className="text-[10px] px-1.5 py-0.2 rounded bg-surface-2 text-fg-subtle border border-line-subtle"
              >
                #{tag.trim()}
              </span>
            ))}

          {task.focus_seconds ? (
            <span className="text-[10px] inline-flex items-center gap-1 text-emerald-300/80">
              <Timer className="w-3 h-3" />
              已专注 {formatFocusDuration(task.focus_seconds)}
            </span>
          ) : null}

          <button
            onClick={(event) => {
              event.stopPropagation();
              onStartFocus(task);
            }}
            title="开始 25 分钟专注"
            className={`ml-auto text-[10px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 active:scale-95 transition-all ${
              focusTaskId === task.id
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse"
                : "bg-surface-2 text-fg-subtle hover:text-emerald-300 border-line-subtle hover:border-emerald-500/40"
            }`}
          >
            <Timer className="w-3 h-3" />
            {focusTaskId === task.id ? "专注中" : "专注"}
          </button>
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  column,
  tasks,
  projects,
  focusTaskId,
  onStartFocus,
  onDelete,
  onOpenDetail,
}: {
  column: (typeof COLUMNS)[number];
  tasks: Task[];
  projects?: Project[];
  focusTaskId: number | null;
  onStartFocus: (task: Task) => void;
  onDelete: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { status: column.id },
  });

  return (
    <div
      ref={setNodeRef}
      className={`glass-card rounded-3xl p-4 flex flex-col min-h-[500px] transition-colors ${
        isOver ? "border-blue-500/40 bg-blue-500/5" : ""
      }`}
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${column.accent}`} />
          <h3 className="text-xs font-semibold text-fg-strong">{column.label}</h3>
        </div>
        <span className="num-tabular text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted">
          {tasks.length}
        </span>
      </div>

      <SortableContext
        items={tasks.map((task) => `task-${task.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-3 flex-1 overflow-y-auto">
          {tasks.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-fg-subtle border border-dashed border-line-subtle rounded-2xl">
              暂无任务，拖到这里
            </div>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard
                key={task.id}
                task={task}
                projectName={
                  projects?.find((project) => project.id === task.project_id)?.name
                }
                focusTaskId={focusTaskId}
                onStartFocus={onStartFocus}
                onDelete={onDelete}
                onOpenDetail={onOpenDetail}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function KanbanView({
  tasks,
  automations = [],
  projects,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onOpenDetail,
}: KanbanViewProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [tags, setTags] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projectFilter, setProjectFilter] = useState<"all" | "none" | number>("all");
  const focus = useFocusTimer();

  const visibleTasks = tasks.filter((task) => {
    if (projectFilter === "all") return true;
    if (projectFilter === "none") return task.project_id == null;
    return task.project_id === projectFilter;
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = Number(String(active.id).replace("task-", ""));
    const task = tasks.find((item) => item.id === taskId);
    if (!task) return;

    const overStatus =
      (over.data.current?.status as TaskStatus | undefined) ??
      (COLUMNS.some((column) => column.id === over.id) ? (over.id as TaskStatus) : undefined);
    if (!overStatus || overStatus === task.status) return;
    onUpdateTask({ id: task.id, status: overStatus });
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      priority,
      tags: tags.trim(),
      status: "todo",
      due_date: dueDate || null,
      project_id: projectId ? Number(projectId) : null,
    });

    setTitle("");
    setDescription("");
    setTags("");
    setDueDate("");
    setProjectId("");
    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-24">
      <div className="glass-card p-5 rounded-3xl space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-fg-strong">自动化任务</h3>
          <span className="text-[11px] text-fg-subtle">
            共 {automations.length} 条（运行中 {automations.filter((a) => a.enabled === 1).length}）
          </span>
        </div>
        {automations.length === 0 ? (
          <p className="text-xs text-fg-subtle py-2">暂无自动化任务</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {automations.map((auto) => (
              <div
                key={auto.id}
                className="p-3 rounded-2xl bg-surface-1 border border-line-subtle flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-fg-strong truncate">{auto.name}</div>
                  <div className="text-[10px] text-fg-subtle truncate">{auto.probe}</div>
                </div>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                    auto.enabled === 1
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-surface-2 text-fg-subtle"
                  }`}
                >
                  {auto.enabled === 1 ? "启用" : "暂停"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">任务待办与看板</h2>
            <p className="text-xs text-fg-muted">拖动卡片跨列流转，点击卡片查看完整详情</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={String(projectFilter)}
            onChange={(event) => {
              const value = event.target.value;
              setProjectFilter(
                value === "all" ? "all" : value === "none" ? "none" : Number(value)
              );
            }}
            className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
          >
            <option value="all">全部项目</option>
            <option value="none">未归属项目</option>
            {(projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建任务</span>
          </button>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {COLUMNS.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              tasks={visibleTasks.filter((task) => task.status === column.id)}
              projects={projects}
              focusTaskId={focus.taskId}
              onStartFocus={(task) => startFocus(task, 25)}
              onDelete={onDeleteTask}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      </DndContext>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddModalOpen(false)}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-line shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-fg-strong mb-4">新建任务</h3>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">任务标题</label>
                <input
                  type="text"
                  required
                  placeholder="例如：优化深色模式对比度"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  详细描述（可选）
                </label>
                <textarea
                  rows={3}
                  placeholder="补充背景或具体步骤……"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">优先级</label>
                  <select
                    value={priority}
                    onChange={(event) => setPriority(event.target.value as TaskPriority)}
                    className="w-full bg-surface-solid border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  >
                    <option value="low">低</option>
                    <option value="medium">普通</option>
                    <option value="high">高优先级</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    标签（逗号分隔）
                  </label>
                  <input
                    type="text"
                    placeholder="开发, 缺陷, 界面"
                    value={tags}
                    onChange={(event) => setTags(event.target.value)}
                    className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    所属项目（可选）
                  </label>
                  <select
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    className="w-full bg-surface-solid border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  >
                    <option value="">未归属</option>
                    {(projects ?? []).map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    截止日期（可选）
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20"
                >
                  创建任务
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
