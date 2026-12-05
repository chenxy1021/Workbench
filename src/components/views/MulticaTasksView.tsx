"use client";

import React, { useEffect, useState } from "react";
import { Activity, FolderOpen, Loader2, RefreshCw, Terminal } from "lucide-react";
import { getDataAdapter } from "@/lib/data-adapter";
import { MulticaTask, MulticaTasksResult } from "@/types/workbench";

interface MulticaTasksViewProps {
  onNotify?: (text: string, type?: "success" | "error") => void;
}

const STATUS_LABELS: Record<string, string> = {
  todo: "待办",
  in_progress: "进行中",
  in_review: "待复核",
  blocked: "受阻",
  done: "已完成",
  cancelled: "已取消",
  backlog: "积压",
};

function formatUpdated(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

export function MulticaTasksView({ onNotify }: MulticaTasksViewProps) {
  const [result, setResult] = useState<MulticaTasksResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"active" | "completed">("active");

  const load = async () => {
    setLoading(true);
    try {
      setResult(await getDataAdapter().multica.tasks());
    } catch (error) {
      setResult({
        available: false,
        error: error instanceof Error ? error.message : "读取 Multica 任务失败",
        activeCount: 0,
        completedCount: 0,
        tasks: [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getDataAdapter().multica.tasks();
        if (!cancelled) setResult(data);
      } catch (error) {
        if (cancelled) return;
        setResult({
          available: false,
          error: error instanceof Error ? error.message : "读取 Multica 任务失败",
          activeCount: 0,
          completedCount: 0,
          tasks: [],
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openDir = async (task: MulticaTask) => {
    if (!task.workdir) return;
    try {
      await getDataAdapter().system.open(task.workdir, "");
      onNotify?.(`已打开 ${task.workdir}`);
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "打开目录失败", "error");
    }
  };

  const isDone = (task: MulticaTask) =>
    ["done", "completed", "cancelled", "canceled"].includes(
      (task.statusCategory || task.status).toLowerCase()
    );

  const visible = (result?.tasks ?? []).filter((task) =>
    filter === "completed" ? isDone(task) : !isDone(task)
  );
  const count = filter === "completed" ? result?.completedCount : result?.activeCount;

  return (
    <div className="space-y-5 pb-24">
      <div className="glass-card p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">Multica 任务</h2>
            <p className="text-xs text-fg-muted">只读本机 multica CLI；只统计数量，不写回平台</p>
          </div>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs text-fg inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          刷新
        </button>
      </div>

      {!loading && result && !result.available && (
        <div className="glass-card p-5 rounded-3xl border border-amber-500/25 bg-amber-500/5 text-xs text-amber-200/90 flex items-start gap-2">
          <Terminal className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p>{result.error}</p>
            <p className="mt-1 text-amber-200/60">
              需要本机可执行 <code className="font-mono">multica issue list</code>，或设置
              <code className="font-mono"> MULTICA_CLI_PATH</code>。
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {(
          [
            { id: "active", label: "进行中", value: result?.activeCount ?? 0, tone: "text-emerald-300" },
            { id: "completed", label: "已完成", value: result?.completedCount ?? 0, tone: "text-fg-muted" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setFilter(item.id)}
            className={`glass-card p-4 rounded-2xl text-left transition-all ${
              filter === item.id ? "border-blue-500/40 bg-blue-500/5" : ""
            }`}
          >
            <div className="text-[11px] text-fg-subtle">{item.label}</div>
            <div className={`num-tabular text-2xl font-semibold ${item.tone}`}>{item.value}</div>
          </button>
        ))}
      </div>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between">
          <span className="text-xs text-fg-muted">
            {filter === "active" ? "进行中" : "已完成"} · {count ?? 0} 条
          </span>
          <span className="text-[10px] text-fg-subtle">按最近更新排序</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-fg-subtle">正在读取…</div>
        ) : visible.length === 0 ? (
          <div className="py-12 text-center text-xs text-fg-subtle">
            {result?.available ? "没有符合条件的任务" : "未连接 Multica CLI"}
          </div>
        ) : (
          <ul className="divide-y divide-line-subtle">
            {visible.map((task) => (
              <li key={task.id} className="px-4 py-3 flex items-center gap-3">
                <span className="text-[10px] font-mono text-fg-subtle shrink-0 w-20">
                  {task.identifier}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-fg-strong truncate">{task.title}</div>
                  <div className="text-[10px] text-fg-subtle mt-0.5">
                    {STATUS_LABELS[task.status] ?? task.status} · 更新于 {formatUpdated(task.updatedAt)}
                  </div>
                </div>
                <button
                  onClick={() => void openDir(task)}
                  disabled={!task.workdir}
                  title={task.workdir ?? "任务描述里没有工作目录"}
                  className="p-1.5 rounded-lg text-fg-subtle hover:text-fg hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <FolderOpen className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
