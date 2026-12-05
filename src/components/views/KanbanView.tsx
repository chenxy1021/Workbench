"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  CheckSquare,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { Task, TaskPriority, TaskStatus, NewTaskInput } from "@/types/workbench";

interface KanbanViewProps {
  tasks: Task[];
  onAddTask: (data: NewTaskInput) => void;
  onUpdateTask: (data: Partial<Task> & { id: number }) => void;
  onDeleteTask: (id: number) => void;
}

export function KanbanView({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: KanbanViewProps) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [tags, setTags] = useState("");

  const columns: { id: TaskStatus; label: string; accent: string; tasks: Task[] }[] = [
    {
      id: "todo",
      label: "待办事项",
      accent: "bg-blue-500",
      tasks: tasks.filter((t) => t.status === "todo"),
    },
    {
      id: "in_progress",
      label: "进行中",
      accent: "bg-amber-500",
      tasks: tasks.filter((t) => t.status === "in_progress"),
    },
    {
      id: "done",
      label: "已完成",
      accent: "bg-emerald-500",
      tasks: tasks.filter((t) => t.status === "done"),
    },
  ];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      priority,
      tags: tags.trim(),
      status: "todo",
    });

    setTitle("");
    setDescription("");
    setTags("");
    setIsAddModalOpen(false);
  };

  const getPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case "urgent":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 font-medium">
            紧急
          </span>
        );
      case "high":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
            高优先级
          </span>
        );
      case "low":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-500/20 text-gray-300 border border-gray-500/30 font-medium">
            低
          </span>
        );
      default:
        return (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
            普通
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">任务待办与看板</h2>
            <p className="text-xs text-fg-muted">清晰掌控日常开发与重要计划进展</p>
          </div>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建任务</span>
        </button>
      </div>

      {/* 3-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {columns.map((col) => (
          <div
            key={col.id}
            className="glass-card rounded-3xl p-4 flex flex-col min-h-[500px]"
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${col.accent}`} />
                <h3 className="text-xs font-semibold text-fg-strong">
                  {col.label}
                </h3>
              </div>
              <span className="num-tabular text-[11px] font-mono px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted">
                {col.tasks.length}
              </span>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto">
              {col.tasks.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-xs text-fg-subtle border border-dashed border-line-subtle rounded-2xl">
                  暂无任务
                </div>
              ) : (
                col.tasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-4 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-line-subtle hover:border-line transition-all space-y-2.5 group shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold text-fg-strong group-hover:text-fg-strong leading-relaxed">
                        {task.title}
                      </h4>
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400 hover:bg-red-500/20 active:scale-90 rounded-md transition-all shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {task.description && (
                      <p className="text-[11px] text-fg-muted leading-normal line-clamp-3">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {getPriorityBadge(task.priority)}
                      {task.tags &&
                        task.tags.split(",").map((t: string) => (
                          <span
                            key={t}
                            className="text-[10px] px-1.5 py-0.2 rounded bg-surface-2 text-fg-subtle border border-line-subtle"
                          >
                            #{t.trim()}
                          </span>
                        ))}
                    </div>

                    <div className="pt-2 border-t border-line-subtle flex items-center justify-between">
                      {col.id === "todo" && (
                        <button
                          onClick={() => onUpdateTask({ id: task.id, status: "in_progress" })}
                          className="w-full py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 active:scale-95 text-blue-300 border border-blue-500/20 text-[11px] font-medium transition-all flex items-center justify-center gap-1"
                        >
                          <span>开始处理</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}

                      {col.id === "in_progress" && (
                        <div className="w-full flex items-center gap-2">
                          <button
                            onClick={() => onUpdateTask({ id: task.id, status: "todo" })}
                            className="flex-1 py-1 rounded-lg bg-surface-1 hover:bg-surface-3 active:scale-95 text-fg-muted text-[11px] transition-all flex items-center justify-center gap-1"
                          >
                            <ArrowLeft className="w-3 h-3" />
                            <span>回退</span>
                          </button>
                          <button
                            onClick={() => onUpdateTask({ id: task.id, status: "done" })}
                            className="flex-1 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-all flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>完成</span>
                          </button>
                        </div>
                      )}

                      {col.id === "done" && (
                        <button
                          onClick={() => onUpdateTask({ id: task.id, status: "in_progress" })}
                          className="w-full py-1 rounded-lg bg-surface-1 hover:bg-surface-3 active:scale-95 text-fg-muted hover:text-fg text-[11px] transition-all flex items-center justify-center gap-1"
                        >
                          <span>重新开启</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Task Modal */}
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
            <h3 className="text-base font-semibold text-fg-strong mb-4">
              新建任务
            </h3>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  任务标题
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：优化深色模式对比度"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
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
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1.5">
                    优先级
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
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
                    onChange={(e) => setTags(e.target.value)}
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
