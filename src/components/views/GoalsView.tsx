"use client";

import React, { useState } from "react";
import { Target, Plus, Trash2, ExternalLink, RefreshCw, HelpCircle } from "lucide-react";
import { Goal, NewGoalInput, Project } from "@/types/workbench";

type NotifyType = "success" | "error" | "info";

interface GoalsViewProps {
  goals: Goal[];
  projects: Project[];
  onCreate: (input: NewGoalInput) => void | Promise<void>;
  onUpdate: (input: Partial<Goal> & { id: number }) => void | Promise<void>;
  onRemove: (id: number) => void | Promise<void>;
  onOpenProject?: (project: Project) => void;
  onNotify?: (text: string, type?: NotifyType) => void;
}

function formatDate(value?: string | null): string {
  if (!value) return "未设定";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("zh-CN");
}

export function GoalsView({
  goals,
  projects,
  onCreate,
  onUpdate,
  onRemove,
  onOpenProject,
  onNotify,
}: GoalsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [unit, setUnit] = useState("");
  const [deadline, setDeadline] = useState("");
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !targetValue) return;
    await onCreate({
      title: title.trim(),
      target_value: Number(targetValue),
      unit: unit.trim(),
      deadline: deadline || null,
      source: "手动",
    });
    setTitle("");
    setTargetValue("");
    setUnit("");
    setDeadline("");
    setShowForm(false);
  };

  const saveCurrent = (goal: Goal) => {
    const raw = drafts[goal.id];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    if (trimmed === "") {
      void onUpdate({ id: goal.id, current_value: null });
    } else {
      const value = Number(trimmed);
      if (!Number.isFinite(value)) {
        onNotify?.("当前值必须是数字，或留空表示待确认", "error");
        return;
      }
      void onUpdate({ id: goal.id, current_value: value });
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[goal.id];
      return next;
    });
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-violet-500/10 text-violet-400 border border-violet-500/20">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">数字目标</h2>
            <p className="text-xs text-fg-muted">
              没有确定数据时显示「待确认」，绝不用 0 冒充
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowForm((prev) => !prev)}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          新增目标
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="目标名称"
            required
            className="sm:col-span-2 bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <input
            type="number"
            value={targetValue}
            onChange={(event) => setTargetValue(event.target.value)}
            placeholder="目标值"
            required
            className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <input
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="单位"
            className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <input
            type="date"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="sm:col-span-5 justify-self-end px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            保存
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {goals.map((goal) => {
          const hasValue = goal.current_value !== null && goal.current_value !== undefined;
          const percent = hasValue
            ? Math.max(0, Math.min(100, (goal.current_value! / Math.max(goal.target_value, 1)) * 100))
            : 0;
          const project = projects.find((item) => item.id === goal.project_id);

          return (
            <div key={goal.id} className="glass-card rounded-2xl p-5 space-y-3 group">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-fg-strong">{goal.title}</h3>
                <button
                  onClick={() => void onRemove(goal.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-end gap-2">
                {hasValue ? (
                  <span className="text-2xl font-semibold num-tabular text-fg-strong">
                    {goal.current_value}
                  </span>
                ) : (
                  <span className="text-sm px-2 py-1 rounded-lg bg-surface-2 text-amber-300 inline-flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" />
                    待确认
                  </span>
                )}
                <span className="text-xs text-fg-subtle mb-1">
                  / {goal.target_value} {goal.unit}
                </span>
              </div>

              <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                {hasValue ? (
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-400"
                    style={{ width: `${percent}%` }}
                  />
                ) : (
                  <div className="h-full w-full bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,var(--line-subtle)_4px,var(--line-subtle)_8px)] opacity-60" />
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-fg-subtle">
                <span>截止 {formatDate(goal.deadline)}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" />
                  {goal.source || "待接入"} · {goal.synced_at ? formatDate(goal.synced_at) : "未同步"}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
                <input
                  value={drafts[goal.id] ?? ""}
                  onChange={(event) =>
                    setDrafts((prev) => ({ ...prev, [goal.id]: event.target.value }))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      saveCurrent(goal);
                    }
                  }}
                  placeholder="更新当前值，留空=待确认"
                  className="flex-1 bg-surface-1 border border-line-subtle focus:border-blue-500 rounded-lg px-2.5 py-1.5 text-[11px] text-fg-strong outline-none"
                />
                <button
                  onClick={() => saveCurrent(goal)}
                  disabled={drafts[goal.id] === undefined}
                  className="text-[10px] px-2.5 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 disabled:opacity-40 text-fg-muted hover:text-fg-strong"
                >
                  更新
                </button>
                {project && (
                  <button
                    onClick={() => onOpenProject?.(project)}
                    title={`关联项目：${project.name}`}
                    className="text-fg-subtle hover:text-blue-300 p-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {goals.length === 0 && (
        <p className="text-xs text-fg-subtle text-center py-12">还没有目标，点「新增目标」开始。</p>
      )}
    </div>
  );
}
