"use client";

import React, { useState } from "react";
import {
  Activity,
  RefreshCw,
  Pause,
  Play,
  Plus,
  Trash2,
  AlertTriangle,
  CircleDot,
  Timer,
  FolderClock,
  HeartPulse,
  Radio,
} from "lucide-react";
import { Automation, AutomationHealth, AutomationProbe, NewAutomationInput } from "@/types/workbench";

type NotifyType = "success" | "error" | "info";

interface AutomationsViewProps {
  automations: Automation[];
  onUpdate: (input: Partial<Automation> & { id: number }) => void | Promise<void>;
  onCreate: (input: NewAutomationInput) => void | Promise<void>;
  onRemove: (id: number) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onNotify?: (text: string, type?: NotifyType) => void;
}

const HEALTH_META: Record<
  AutomationHealth,
  { label: string; dot: string; chip: string; ring: string }
> = {
  green: {
    label: "正常",
    dot: "bg-emerald-400",
    chip: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    ring: "border-emerald-500/20",
  },
  yellow: {
    label: "偏慢",
    dot: "bg-amber-400",
    chip: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    ring: "border-amber-500/25",
  },
  red: {
    label: "异常",
    dot: "bg-red-400",
    chip: "bg-red-500/15 text-red-300 border-red-500/30",
    ring: "border-red-500/30",
  },
  gray: {
    label: "从未观测",
    dot: "bg-fg-subtle",
    chip: "bg-surface-2 text-fg-subtle border-line-subtle",
    ring: "border-line",
  },
  on_demand: {
    label: "按需",
    dot: "bg-blue-400",
    chip: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    ring: "border-blue-500/20",
  },
  paused: {
    label: "手动暂停",
    dot: "bg-zinc-500",
    chip: "bg-surface-2 text-fg-muted border-line-subtle",
    ring: "border-line",
  },
};

const PROBE_LABEL: Record<AutomationProbe, string> = {
  dir_mtime: "产出目录",
  heartbeat_file: "心跳文件",
  port: "端口监听",
};

const PROBE_ICON: Record<AutomationProbe, React.ReactNode> = {
  dir_mtime: <FolderClock className="w-3 h-3" />,
  heartbeat_file: <HeartPulse className="w-3 h-3" />,
  port: <Radio className="w-3 h-3" />,
};

function formatTime(value?: string | null): string {
  if (!value) return "从未";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

export function AutomationsView({
  automations,
  onUpdate,
  onCreate,
  onRemove,
  onRefresh,
  onNotify,
}: AutomationsViewProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [cadence, setCadence] = useState("1440");
  const [probe, setProbe] = useState<AutomationProbe>("heartbeat_file");
  const [target, setTarget] = useState("");
  const [onDemand, setOnDemand] = useState(false);

  const abnormal = automations.filter(
    (item) => item.health === "red" || item.health === "yellow"
  ).length;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      onNotify?.("自动化状态已刷新");
    } finally {
      setRefreshing(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate({
      name: name.trim(),
      cadence_minutes: onDemand ? 0 : Number(cadence) || 1440,
      probe,
      target: target.trim(),
      on_demand: onDemand ? 1 : 0,
      enabled: 1,
    });
    setName("");
    setTarget("");
    setShowForm(false);
  };

  const togglePause = (item: Automation) => {
    void onUpdate({ id: item.id, enabled: item.enabled === 1 ? 0 : 1 });
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">自动化健康看板</h2>
            <p className="text-xs text-fg-muted">
              7 条线 · {abnormal > 0 ? `${abnormal} 条红 / 黄异常` : "全部在节律内"} · 只看上次运行、产出与状态灯
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refresh}
            className="px-3 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 border border-line text-xs text-fg-muted hover:text-fg-strong active:scale-95 transition-all flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            立即探测
          </button>
          <button
            onClick={() => setShowForm((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            新增
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="自动化名称"
            required
            className="bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <select
            value={probe}
            onChange={(event) => setProbe(event.target.value as AutomationProbe)}
            className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
          >
            <option value="heartbeat_file">心跳文件</option>
            <option value="dir_mtime">产出目录</option>
            <option value="port">端口监听</option>
          </select>
          <input
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder={probe === "port" ? "端口号，如 3000" : probe === "dir_mtime" ? "产出目录 ~/..." : "心跳名，如 qq-bot"}
            className="sm:col-span-2 bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={cadence}
              onChange={(event) => setCadence(event.target.value)}
              disabled={onDemand}
              title="期望间隔（分钟）"
              className="w-20 bg-surface-1 border border-line rounded-xl px-2 py-2 text-xs text-fg-strong outline-none disabled:opacity-40"
            />
            <label className="text-[11px] text-fg-muted flex items-center gap-1">
              <input
                type="checkbox"
                checked={onDemand}
                onChange={(event) => setOnDemand(event.target.checked)}
              />
              按需
            </label>
          </div>
          <button
            type="submit"
            className="sm:col-span-5 justify-self-end px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            保存
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {automations.map((item) => {
          const health = item.health ?? "gray";
          const meta = HEALTH_META[health];
          const lastRun = item.observed_at || item.last_run_at;
          const output = item.observed_output || item.last_output;

          return (
            <div
              key={item.id}
              className={`glass-card rounded-2xl p-4 border ${meta.ring} flex flex-col gap-3 group`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full ${meta.dot} shrink-0`} />
                  <h3 className="text-sm font-semibold text-fg-strong truncate">{item.name}</h3>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${meta.chip}`}>
                  {meta.label}
                </span>
              </div>

              {item.description && (
                <p className="text-[11px] text-fg-subtle line-clamp-1">{item.description}</p>
              )}

              <dl className="space-y-1.5 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Timer className="w-3 h-3 text-fg-subtle" />
                  <dt className="text-fg-subtle">上次运行</dt>
                  <dd className="ml-auto font-mono text-fg-muted">{formatTime(lastRun)}</dd>
                </div>
                <div className="flex items-start gap-1.5">
                  <CircleDot className="w-3 h-3 text-fg-subtle mt-0.5" />
                  <dt className="text-fg-subtle shrink-0">上次产出</dt>
                  <dd className="ml-auto text-right text-fg-muted line-clamp-2">
                    {output || item.probe_error || "暂无记录"}
                  </dd>
                </div>
                <div className="flex items-center gap-1.5 text-fg-subtle">
                  {PROBE_ICON[item.probe]}
                  <span>
                    {PROBE_LABEL[item.probe]} · {item.target || "未配置"}
                  </span>
                  <span className="ml-auto font-mono">
                    {item.on_demand === 1 ? "按需" : item.cadence_minutes > 0 ? `${item.cadence_minutes}m` : "—"}
                  </span>
                </div>
              </dl>

              <div className="flex items-center gap-1.5 pt-1 border-t border-line-subtle">
                <button
                  onClick={() => togglePause(item)}
                  className="text-[10px] px-2 py-1 rounded-lg bg-surface-1 hover:bg-surface-3 text-fg-muted hover:text-fg-strong transition-all inline-flex items-center gap-1"
                >
                  {item.enabled === 1 ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {item.enabled === 1 ? "暂停监控" : "恢复监控"}
                </button>
                {item.health === "red" && (
                  <span className="text-[10px] text-red-300 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> 超过 3x 间隔
                  </span>
                )}
                <button
                  onClick={() => void onRemove(item.id)}
                  title="移除监控"
                  className="ml-auto opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {automations.length === 0 && (
        <p className="text-xs text-fg-subtle text-center py-12">还没有自动化监控，点「新增」添加。</p>
      )}

      <p className="text-[11px] text-fg-subtle px-2">
        判定：正常绿（≤1.5x 间隔）· 偏慢黄（&gt;1.5x）· 异常红（&gt;3x）· 灰（从未观测）· 按需不考核 · 暂停单独标注。
        心跳文件位于 ~/.workbench/heartbeats/&lt;name&gt;.json。
      </p>
    </div>
  );
}
