"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Cpu,
  HardDrive,
  ExternalLink,
  Circle,
  Copy,
  Check,
  Play,
  Flame,
  Sparkles,
  ArrowUpRight,
  FolderGit2,
  CheckCircle2,
  GripVertical,
  SlidersHorizontal,
  PanelRight,
  Radar,
  Bot,
  Power,
  RefreshCw,
  Terminal,
  Inbox,
  Rss,
  GitBranch,
  ListTodo,
  StickyNote,
  BookmarkPlus,
  Trash2,
  Sun,
  Activity,
  Target,
} from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Bookmark,
  DashboardLayout,
  DashboardWidgetId,
  DetailItem,
  ListeningPort,
  NavTab,
  Note,
  Project,
  Task,
} from "@/types/workbench";
import { useSystemStats } from "@/lib/hooks/useSystemStats";
import { usePorts } from "@/lib/hooks/usePorts";
import { useAgentClis } from "@/lib/hooks/useAgentClis";
import { useFocusStats } from "@/lib/hooks/useFocusStats";
import { useInbox } from "@/lib/hooks/useInbox";
import { useFeeds } from "@/lib/hooks/useFeeds";
import { useAutomations } from "@/lib/hooks/useAutomations";
import { useGoals } from "@/lib/hooks/useGoals";
import { buildHeatmapCells, HEAT_LEVEL_CLASS } from "@/lib/focus-heatmap";
import { formatFocusDuration } from "@/lib/hooks/useFocusTimer";
import { getDataAdapter } from "@/lib/data-adapter";

interface DashboardViewProps {
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  onOpenBookmark: (bm: Bookmark) => void;
  onToggleTask: (task: Task) => void;
  onOpenProject: (proj: Project) => void;
  onNavigateTab: (tab: NavTab) => void;
  onOpenDetail?: (item: DetailItem) => void;
  onNotify?: (text: string, type?: "success" | "error" | "info") => void;
  onRefreshAll?: () => void | Promise<void>;
}

const DEFAULT_ORDER: DashboardWidgetId[] = [
  "hero",
  "monitor",
  "tasks",
  "social-data",
  "feeds",
  "note",
  "task-status",
  "launcher",
  "projects",
  "ports",
  "agents",
  "heatmap",
  "automation-alerts",
  "goals",
  "inbox",
];

const WIDGET_LABEL: Record<DashboardWidgetId, string> = {
  hero: "问候与快捷入口",
  monitor: "系统状态",
  launcher: "高频启动台",
  tasks: "待办",
  note: "笔记",
  projects: "本地开发工作区",
  ports: "本地端口雷达",
  agents: "Agent CLI 状态",
  heatmap: "推进热力图",
  "task-status": "任务状态",
  "social-data": "数据看板",
  "automation-alerts": "自动化异常",
  goals: "目标进度",
  inbox: "快速收件箱",
  feeds: "技术动态",
};

const WIDGET_SPAN: Record<DashboardWidgetId, string> = {
  hero: "md:col-span-7",
  monitor: "md:col-span-5",
  launcher: "md:col-span-8",
  tasks: "md:col-span-6",
  "social-data": "md:col-span-6",
  note: "md:col-span-6",
  "task-status": "md:col-span-6",
  projects: "md:col-span-6",
  ports: "md:col-span-6",
  agents: "md:col-span-6",
  heatmap: "md:col-span-12",
  "automation-alerts": "md:col-span-4",
  goals: "md:col-span-4",
  inbox: "md:col-span-6",
  feeds: "md:col-span-6",
};

const WIDGET_CARD: Record<DashboardWidgetId, string> = {
  hero: "glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between",
  monitor: "glass-card rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between",
  launcher: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  tasks: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "social-data": "glass-card rounded-3xl p-6 flex flex-col justify-between",
  note: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "task-status": "glass-card rounded-3xl p-6 flex flex-col justify-between",
  projects: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  ports: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  agents: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  heatmap: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "automation-alerts": "glass-card rounded-3xl p-6 flex flex-col justify-between",
  goals: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  inbox: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  feeds: "glass-card rounded-3xl p-6 flex flex-col justify-between",
};

function normalizeLayout(input: Partial<DashboardLayout> | null): DashboardLayout {
  const known = (ids: unknown): DashboardWidgetId[] =>
    Array.isArray(ids)
      ? ids.filter((id): id is DashboardWidgetId => DEFAULT_ORDER.includes(id as DashboardWidgetId))
      : [];
  const savedOrder = known(input?.order);
  const order = [...savedOrder, ...DEFAULT_ORDER.filter((id) => !savedOrder.includes(id))];
  const hidden = known(input?.hidden);
  return { order, hidden };
}

function SortableWidget({
  id,
  span,
  cardClassName,
  delay,
  children,
}: {
  id: DashboardWidgetId;
  span: string;
  cardClassName: string;
  delay: number;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  return (
    <motion.div
      ref={setNodeRef}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`${span} relative ${isDragging ? "z-30 opacity-90" : ""}`}
    >
      <button
        {...attributes}
        {...listeners}
        title="拖动调整顺序"
        className="absolute -top-1.5 -left-1.5 z-30 p-1 rounded-md bg-surface-2 border border-line text-fg-subtle hover:text-fg-strong opacity-0 hover:opacity-100 focus:opacity-100 cursor-grab active:cursor-grabbing transition-opacity"
      >
        <GripVertical className="w-3 h-3" />
      </button>
      <div className={`${cardClassName} h-full`}>{children}</div>
    </motion.div>
  );
}

export function DashboardView({
  bookmarks,
  tasks,
  notes,
  projects,
  onOpenBookmark,
  onToggleTask,
  onOpenProject,
  onNavigateTab,
  onOpenDetail,
  onNotify,
  onRefreshAll,
}: DashboardViewProps) {
  // 系统指标只在本组件订阅，CPU/内存刷新不会牵连整页
  const systemStats = useSystemStats();
  const { ports, refresh: refreshPorts, kill: killPortProcess } = usePorts();
  const { agents, loading: agentsLoading, refresh: refreshAgents } = useAgentClis();
  const focusStats = useFocusStats(84);
  const inbox = useInbox();
  const feeds = useFeeds();
  const automations = useAutomations([], onNotify ?? (() => undefined));
  const goals = useGoals([], onNotify ?? (() => undefined));

  const todayKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  })();
  const pinnedToday = tasks.filter((task) => task.pinned_date === todayKey);
  const abnormalAutomations = automations.automations.filter(
    (item) => item.health === "red" || item.health === "yellow"
  );

  const heatCells = buildHeatmapCells(focusStats.data, 12);
  const totalFocusSeconds = focusStats.data.reduce((sum, day) => sum + day.focusSeconds, 0);
  const totalCompleted = focusStats.data.reduce((sum, day) => sum + day.completedTasks, 0);

  const convertInbox = async (id: number, target: "bookmark" | "note" | "task") => {
    try {
      const result = await inbox.convert(id, target);
      await onRefreshAll?.();
      const label = target === "bookmark" ? "书签" : target === "note" ? "笔记" : "任务";
      onNotify?.(`已转为${label}：${result.title}`);
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "转换失败", "error");
    }
  };

  const discardInbox = async (id: number) => {
    try {
      await inbox.remove(id);
      onNotify?.("已丢弃收件箱条目");
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "删除失败", "error");
    }
  };

  const openFeedLink = async (link: string) => {
    try {
      await getDataAdapter().system.open(link, "");
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "打开链接失败", "error");
    }
  };

  const openPort = async (port: ListeningPort) => {
    try {
      await getDataAdapter().system.open(port.url, "");
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "打开端口失败", "error");
    }
  };

  const handleKillPort = async (port: ListeningPort) => {
    try {
      await killPortProcess(port.pid);
      onNotify?.(`已终止 ${port.process}（PID ${port.pid}），释放端口 ${port.port}`);
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : "终止进程失败", "error");
    }
  };
  const [copiedNoteId, setCopiedNoteId] = useState<number | null>(null);
  const [layout, setLayout] = useState<DashboardLayout>(() => normalizeLayout(null));
  const [layoutOpen, setLayoutOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  useEffect(() => {
    let cancelled = false;
    getDataAdapter()
      .settings.getAll()
      .then((settings) => {
        if (cancelled) return;
        const raw = settings["dashboard-layout"];
        if (typeof raw !== "string") return;
        try {
          setLayout(normalizeLayout(JSON.parse(raw) as Partial<DashboardLayout>));
        } catch {
          // 配置损坏时回落到默认布局
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: DashboardLayout) => {
    setLayout(next);
    void getDataAdapter()
      .settings.set("dashboard-layout", JSON.stringify(next))
      .catch(() => {});
  }, []);

  const toggleWidget = (id: DashboardWidgetId) => {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((item) => item !== id)
      : [...layout.hidden, id];
    persist({ ...layout, hidden });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = layout.order.indexOf(active.id as DashboardWidgetId);
    const newIndex = layout.order.indexOf(over.id as DashboardWidgetId);
    if (oldIndex < 0 || newIndex < 0) return;
    persist({ ...layout, order: arrayMove(layout.order, oldIndex, newIndex) });
  };

  // Time-aware greeting
  const hour = new Date().getHours();
  let greeting = "你好，探索者";
  let subGreeting = "准备好开启高效的一天了吗？";
  if (hour >= 0 && hour < 6) {
    greeting = "夜深了，注意休息";
    subGreeting = "身体是第一本钱，今晚辛苦了。";
  } else if (hour >= 6 && hour < 12) {
    greeting = "早安，晨光正好";
    subGreeting = "保持专注，创造非凡。";
  } else if (hour >= 12 && hour < 18) {
    greeting = "午后时光，灵感迸发";
    subGreeting = "喝杯咖啡，继续攻克难关。";
  } else {
    greeting = "晚上好，极客之夜";
    subGreeting = "享受沉浸式编码与创作。";
  }

  const topBookmarks = [...bookmarks].sort((a, b) => b.clicks - a.clicks).slice(0, 8);
  const pendingTasks = tasks.filter((t) => t.status !== "done").slice(0, 4);
  const pinnedNote = notes.find((n) => n.is_pinned === 1) || notes[0];

  const handleCopy = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNoteId(id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  const cpuPercent = systemStats?.cpu?.usagePercent ?? 0;
  const memPercent = systemStats?.memory?.usagePercent ?? 0;

  const visibleOrder = layout.order.filter(
    (id) => !layout.hidden.includes(id) && (id !== "note" || Boolean(pinnedNote))
  );

  const widgets: Record<DashboardWidgetId, React.ReactNode> = {
    hero: (
      <>
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>苹果风格极客空间</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-fg-strong">
            {greeting}
          </h1>
          <p className="text-xs sm:text-sm text-fg-muted max-w-md leading-relaxed">
            {subGreeting} 当前核心架构及 SQLite 数据中枢处于就绪状态。
          </p>
        </div>

        <div className="relative z-10 pt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigateTab("kanban")}
            className="px-4 py-2 rounded-xl bg-blue-600/80 hover:bg-blue-600 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/25 flex items-center gap-1.5"
          >
            <span>查看进行中任务</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onNavigateTab("notes")}
            className="px-4 py-2 rounded-xl bg-surface-1 hover:bg-surface-3 active:scale-95 border border-line-subtle text-fg text-xs font-medium transition-all"
          >
            灵感速记
          </button>
          <button
            onClick={() => onNavigateTab("workspace")}
            className="px-4 py-2 rounded-xl bg-surface-1 hover:bg-surface-3 active:scale-95 border border-line-subtle text-fg text-xs font-medium transition-all"
          >
            本地工程
          </button>
        </div>
      </>
    ),

    monitor: (
      <>
        <div className="flex items-center justify-between pb-4 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Cpu className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-fg uppercase tracking-wider">系统状态</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
            正常运行
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 my-4">
          <div className="p-3.5 rounded-2xl bg-surface-1 border border-line-subtle flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-fg-muted mb-2">
              <span>处理器负载</span>
              <Cpu className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div className="num-tabular text-2xl font-bold font-mono text-fg-strong">{cpuPercent}%</div>
            <div className="w-full bg-surface-2 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(cpuPercent, 100)}%` }}
              />
            </div>
            <span className="text-[10px] text-fg-subtle mt-1 truncate">
              {systemStats?.cpu?.cores ?? 8} 核心
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-1 border border-line-subtle flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-fg-muted mb-2">
              <span>内存占用</span>
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="num-tabular text-2xl font-bold font-mono text-fg-strong">{memPercent}%</div>
            <div className="w-full bg-surface-2 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(memPercent, 100)}%` }}
              />
            </div>
            <span className="num-tabular text-[10px] text-fg-subtle mt-1 truncate">
              {systemStats?.memory?.usedGb ?? "0"} / {systemStats?.memory?.totalGb ?? "0"} GB
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-line-subtle flex items-center justify-between text-[11px] text-fg-subtle font-mono">
          <span>主机: {systemStats?.system?.hostname || "chenxyMac"}</span>
          <span className="num-tabular">运行: {systemStats?.system?.uptimeHours || "0"} 小时</span>
        </div>
      </>
    ),

    launcher: (
      <>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-fg-strong">高频启动台</h2>
          </div>
          <button
            onClick={() => onNavigateTab("launcher")}
            className="text-xs text-fg-subtle hover:text-fg-strong transition-colors flex items-center gap-1"
          >
            全部书签 ({bookmarks.length})
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {topBookmarks.map((bm) => (
            <button
              key={bm.id}
              onClick={() => onOpenBookmark(bm)}
              className="group p-3 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-line-subtle hover:border-line-strong active:scale-[0.98] transition-all text-left flex flex-col justify-between h-24 relative overflow-hidden shadow-sm"
            >
              <div className="flex items-start justify-between">
                <span className="w-8 h-8 rounded-xl bg-surface-2 group-hover:bg-blue-500/20 text-fg group-hover:text-blue-300 flex items-center justify-center text-xs font-semibold uppercase tracking-wider transition-colors border border-line">
                  {bm.title.slice(0, 1)}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-fg-faint group-hover:text-fg-muted transition-colors" />
              </div>

              <div>
                <div className="text-xs font-medium text-fg-strong truncate">{bm.title}</div>
                <div className="text-[10px] text-fg-subtle group-hover:text-fg-muted truncate">
                  {bm.category || "常用"}
                </div>
              </div>
            </button>
          ))}
        </div>
      </>
    ),

    tasks: (
      <>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-fg-strong">待办精选</h2>
          </div>
          <button
            onClick={() => onNavigateTab("kanban")}
            className="text-xs text-fg-subtle hover:text-fg-strong transition-colors flex items-center gap-1"
          >
            看板视图
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="space-y-2.5 my-2">
          {pendingTasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle">
              暂无待办事项，尽享轻松时刻 ✨
            </div>
          ) : (
            pendingTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surface-1 border border-line-subtle hover:border-line transition-colors"
              >
                <button
                  onClick={() => onToggleTask(task)}
                  className="mt-0.5 text-fg-subtle hover:text-emerald-400 active:scale-90 transition-all"
                >
                  <Circle className="w-3.5 h-3.5" />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    onClick={() => onOpenDetail?.({ kind: "task", item: task })}
                    className="text-xs text-fg font-medium truncate text-left w-full hover:text-fg-strong transition-colors"
                  >
                    {task.title}
                  </button>
                  {task.priority && (
                    <span
                      className={`inline-block text-[9px] px-1.5 py-0.2 rounded font-medium mt-1 ${
                        task.priority === "urgent"
                          ? "bg-red-500/20 text-red-400 border border-red-500/30"
                          : task.priority === "high"
                            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                            : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      }`}
                    >
                      {task.priority === "urgent"
                        ? "紧急"
                        : task.priority === "high"
                          ? "重要"
                          : "普通"}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 text-right">
          <span className="num-tabular text-[11px] text-fg-subtle">
            剩余 {tasks.filter((t) => t.status !== "done").length} 项待处理
          </span>
        </div>
      </>
    ),

    note: pinnedNote && (
      <>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-violet-500/20 text-violet-300 border border-violet-500/30 shrink-0">
              {pinnedNote.is_snippet === 1 ? "常用代码片段" : "置顶速记"}
            </span>
            <h3 className="text-sm font-semibold text-fg-strong truncate">{pinnedNote.title}</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenDetail && (
              <button
                onClick={() => onOpenDetail({ kind: "note", item: pinnedNote })}
                title="查看详情"
                className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong transition-all text-xs"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => handleCopy(pinnedNote.id, pinnedNote.content)}
              className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 active:scale-95 border border-line-subtle text-fg-muted hover:text-fg-strong transition-all text-xs flex items-center gap-1"
            >
              {copiedNoteId === pinnedNote.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[10px] text-emerald-400">已复制</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="text-[10px]">复制</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-code border border-line-subtle font-mono text-xs text-fg overflow-x-auto whitespace-pre-wrap max-h-36">
          {pinnedNote.content}
        </div>

        <div className="pt-3 text-right">
          <button
            onClick={() => onNavigateTab("notes")}
            className="text-xs text-fg-subtle hover:text-fg-strong transition-colors"
          >
            查看全部笔记 →
          </button>
        </div>
      </>
    ),

    projects: (
      <>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-fg-strong">本地开发工作区</h3>
          </div>
          <button
            onClick={() => onNavigateTab("workspace")}
            className="text-xs text-fg-subtle hover:text-fg-strong transition-colors"
          >
            管理项目 ({projects.length}) →
          </button>
        </div>

        <div className="space-y-2.5">
          {projects.slice(0, 2).map((proj) => (
            <div
              key={proj.id}
              className="p-3 rounded-2xl bg-surface-1 border border-line-subtle hover:border-line flex items-center justify-between transition-colors"
            >
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span
                    title={
                      ports.some((port) => port.projectId === proj.id)
                        ? "有开发服务正在运行"
                        : "当前未检测到监听端口"
                    }
                    className={`w-2 h-2 rounded-full ${
                      ports.some((port) => port.projectId === proj.id)
                        ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                        : "bg-fg-faint/50"
                    }`}
                  />
                  <button
                    onClick={() => onOpenDetail?.({ kind: "project", item: proj })}
                    className="text-xs font-semibold text-fg-strong truncate hover:underline text-left"
                  >
                    {proj.name}
                  </button>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-surface-3 text-fg-muted">
                    {proj.category || "开发"}
                  </span>
                </div>
                <div className="text-[11px] text-fg-subtle font-mono truncate mt-0.5">
                  {proj.path}
                </div>
              </div>

              <button
                onClick={() => onOpenProject(proj)}
                className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-500/30 text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>打开</span>
              </button>
            </div>
          ))}
        </div>

        <div className="pt-2 text-right">
          <span className="text-[11px] text-fg-subtle font-mono">支持用 Cursor / VS Code 打开</span>
        </div>
      </>
    ),

    ports: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Radar className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">本地端口雷达</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-muted num-tabular">
              {ports.length}
            </span>
          </div>
          <button
            onClick={() => void refreshPorts()}
            title="重新扫描"
            className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-90 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2 my-3 max-h-60 overflow-y-auto pr-1">
          {ports.length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle">
              当前没有监听的开发端口
            </div>
          ) : (
            ports.map((port) => (
              <div
                key={`${port.pid}-${port.port}`}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-surface-1 border border-line-subtle hover:border-line transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-mono text-xs text-fg-strong num-tabular shrink-0">
                  :{port.port}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-fg truncate">
                    {port.process}
                    <span className="text-fg-subtle"> · PID {port.pid}</span>
                  </div>
                  {port.projectName && (
                    <div className="text-[10px] text-cyan-300/80 truncate">
                      {port.projectName}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => void openPort(port)}
                  title={`在浏览器打开 ${port.url}`}
                  className="p-1.5 rounded-lg bg-surface-2 hover:bg-blue-500/20 text-fg-muted hover:text-blue-300 active:scale-90 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => void handleKillPort(port)}
                  title="终止进程并释放端口"
                  className="p-1.5 rounded-lg bg-surface-2 hover:bg-red-500/20 text-fg-muted hover:text-red-400 active:scale-90 transition-all"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 text-[11px] text-fg-subtle">
          每 8 秒自动刷新；展示常见开发端口及命中工程的进程
        </div>
      </>
    ),

    agents: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-violet-500/10 text-violet-400">
              <Bot className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">Agent CLI 状态</h3>
          </div>
          <button
            onClick={() => void refreshAgents()}
            title="重新检测"
            className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-90 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${agentsLoading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="space-y-2 my-3">
          {agents.length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle">正在检测本地 Agent CLI…</div>
          ) : (
            agents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-surface-1 border border-line-subtle"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    agent.active
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                      : agent.installed
                        ? "bg-amber-400"
                        : "bg-fg-faint/50"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-fg-strong truncate flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-fg-subtle shrink-0" />
                    {agent.name}
                  </div>
                  <div className="text-[10px] text-fg-subtle truncate font-mono">
                    {agent.version || agent.path || agent.command}
                  </div>
                </div>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-full shrink-0 ${
                    agent.active && agent.configured
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : agent.active
                        ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                        : agent.installed
                          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          : "bg-surface-2 text-fg-subtle border border-line-subtle"
                  }`}
                >
                  {!agent.installed
                    ? "未安装"
                    : !agent.active
                      ? "不可用"
                      : agent.configured
                        ? "已激活"
                        : "已安装"}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 text-[11px] text-fg-subtle">
          只检测二进制与登录配置是否存在，不读取任何密钥内容
        </div>
      </>
    ),

    heatmap: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Flame className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">推进热力图</h3>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-fg-subtle">
            <span className="num-tabular">专注 {formatFocusDuration(totalFocusSeconds)}</span>
            <span className="num-tabular">完成 {totalCompleted} 项</span>
          </div>
        </div>

        <div className="overflow-x-auto py-4">
          <div className="grid grid-flow-col grid-rows-7 gap-1 w-max mx-auto" role="img" aria-label="每日推进热力图">
            {heatCells.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date} · 专注 ${formatFocusDuration(cell.focusSeconds)} · 完成 ${cell.completedTasks} 项`}
                className={`w-3 h-3 rounded-[3px] ${
                  cell.future ? "bg-surface-1/40" : HEAT_LEVEL_CLASS[cell.level]
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-fg-subtle">
          <span>最近 12 周，颜色 = 专注时长 + 完成任务数</span>
          <span className="inline-flex items-center gap-1">
            少
            {([0, 1, 2, 3, 4] as const).map((level) => (
              <span key={level} className={`w-2.5 h-2.5 rounded-[2px] ${HEAT_LEVEL_CLASS[level]}`} />
            ))}
            多
          </span>
        </div>
      </>
    ),

    "task-status": (() => {
      const total = tasks.length;
      const doneCount = tasks.filter((t) => t.status === "done").length;
      const inProgressTasks = tasks.filter((t) => t.status === "in_progress");
      const todoCount = tasks.filter((t) => t.status === "todo").length;
      const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
      return (
        <>
          <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-fg-strong">任务状态</h3>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-muted num-tabular">
                {doneCount}/{total} 完成
              </span>
            </div>
            <button
              onClick={() => onNavigateTab("kanban")}
              className="text-[10px] text-fg-subtle hover:text-fg-strong"
            >
              任务看板 →
            </button>
          </div>
          <div className="my-3 space-y-3">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-fg-muted">整体推进进度</span>
                <span className="font-mono text-fg-strong">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center gap-3 mt-2 text-[10px] text-fg-subtle">
                <span>进行中 {inProgressTasks.length}</span>
                <span>待办 {todoCount}</span>
                <span>已完成 {doneCount}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              {inProgressTasks.length === 0 ? (
                <p className="py-3 text-center text-xs text-fg-subtle">
                  当前没有进行中的任务，去看板挑一项开始吧。
                </p>
              ) : (
                inProgressTasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    onClick={() => onToggleTask(task)}
                    className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-line-subtle text-left"
                  >
                    <span className="text-[11px] text-fg-strong truncate">{task.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 shrink-0">
                      进行中
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      );
    })(),

    "social-data": (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">数据看板</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-muted">
              社交 &amp; 开发账号
            </span>
          </div>
          <button
            onClick={() => onNavigateTab("resources")}
            className="text-[10px] text-fg-subtle hover:text-fg-strong"
          >
            管理账号 →
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 my-3">
          {goals.goals.length > 0 ? (
            goals.goals.slice(0, 4).map((g) => (
              <div
                key={g.id}
                className="p-2.5 rounded-xl bg-surface-1 border border-line-subtle flex flex-col justify-between"
              >
                <span className="text-[11px] text-fg-muted truncate">{g.title}</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-base font-semibold text-fg-strong num-tabular">
                    {g.current_value !== null ? g.current_value : "待同步"}
                  </span>
                  <span className="text-[10px] text-fg-subtle">
                    目标 {g.target_value}
                    {g.unit || ""}
                  </span>
                </div>
              </div>
            ))
          ) : (
            [
              { label: "GitHub Stars", value: "—", hint: "开发账号" },
              { label: "X / 社交粉丝", value: "—", hint: "社交账号" },
              { label: "技术文章阅读", value: "—", hint: "内容平台" },
              { label: "开源提交", value: "—", hint: "本周活跃" },
            ].map((item) => (
              <div
                key={item.label}
                className="p-2.5 rounded-xl bg-surface-1 border border-line-subtle flex flex-col justify-between"
              >
                <span className="text-[11px] text-fg-muted truncate">{item.label}</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-base font-semibold text-fg-strong num-tabular">
                    {item.value}
                  </span>
                  <span className="text-[10px] text-fg-subtle">{item.hint}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </>
    ),

    "automation-alerts": (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Activity className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">自动化异常</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-muted num-tabular">
              {abnormalAutomations.length}
            </span>
          </div>
          <button
            onClick={() => onNavigateTab("automations")}
            className="text-[10px] text-fg-subtle hover:text-fg-strong"
          >
            查看全部 →
          </button>
        </div>
        <div className="space-y-2 my-3">
          {abnormalAutomations.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-subtle">全部自动化都在节律内。</p>
          ) : (
            abnormalAutomations.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 p-2 rounded-xl bg-surface-1 border border-line-subtle"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    item.health === "red" ? "bg-red-400" : "bg-amber-400"
                  }`}
                />
                <span className="text-[11px] text-fg-strong truncate">{item.name}</span>
                <span className="ml-auto text-[10px] text-fg-subtle">
                  {item.health === "red" ? "异常" : "偏慢"}
                </span>
              </div>
            ))
          )}
        </div>
      </>
    ),

    goals: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-violet-500/10 text-violet-400">
              <Target className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">目标进度</h3>
          </div>
          <button
            onClick={() => onNavigateTab("goals")}
            className="text-[10px] text-fg-subtle hover:text-fg-strong"
          >
            查看全部 →
          </button>
        </div>
        <div className="space-y-2.5 my-3">
          {goals.goals.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-subtle">还没有数字目标。</p>
          ) : (
            goals.goals.slice(0, 4).map((goal) => {
              const hasValue = goal.current_value !== null && goal.current_value !== undefined;
              const percent = hasValue
                ? Math.max(0, Math.min(100, (goal.current_value! / Math.max(goal.target_value, 1)) * 100))
                : 0;
              return (
                <div key={goal.id} className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-fg-strong truncate">{goal.title}</span>
                    <span className="ml-auto text-fg-subtle font-mono">
                      {hasValue ? goal.current_value : "待确认"} / {goal.target_value}
                      {goal.unit}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        hasValue ? "bg-blue-500" : "bg-surface-3"
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </>
    ),

    inbox: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Inbox className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">快速收件箱</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-muted num-tabular">
              {inbox.items.length}
            </span>
          </div>
          <span className="text-[10px] text-fg-subtle">⌘K 输入内容即可收拢</span>
        </div>

        <div className="space-y-2 my-3 max-h-56 overflow-y-auto pr-1">
          {inbox.items.length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle">
              收件箱是空的。在 ⌘K 里输入一段链接、日志或灵感即可丢进来。
            </div>
          ) : (
            inbox.items.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-2 p-2 rounded-xl bg-surface-1 border border-line-subtle"
              >
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg-subtle border border-line-subtle shrink-0 mt-0.5">
                  {item.kind === "link" ? "链接" : item.kind === "code" ? "代码" : "文本"}
                </span>
                <p className="text-[11px] text-fg flex-1 min-w-0 line-clamp-2 font-mono">
                  {item.content}
                </p>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => void convertInbox(item.id, "bookmark")}
                    title="转为书签"
                    className="p-1 rounded-md text-fg-subtle hover:text-blue-300 hover:bg-blue-500/15 transition-all"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void convertInbox(item.id, "note")}
                    title="转为笔记"
                    className="p-1 rounded-md text-fg-subtle hover:text-violet-300 hover:bg-violet-500/15 transition-all"
                  >
                    <StickyNote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void convertInbox(item.id, "task")}
                    title="转为任务"
                    className="p-1 rounded-md text-fg-subtle hover:text-emerald-300 hover:bg-emerald-500/15 transition-all"
                  >
                    <ListTodo className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void discardInbox(item.id)}
                    title="丢弃"
                    className="p-1 rounded-md text-fg-subtle hover:text-red-400 hover:bg-red-500/15 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 text-[11px] text-fg-subtle">
          自动识别链接 / 代码 / 文本，转换后自动从收件箱移除
        </div>
      </>
    ),

    feeds: (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Rss className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">技术动态</h3>
          </div>
          <button
            onClick={() => void feeds.refresh()}
            title="刷新订阅"
            className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-90 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${feeds.loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="space-y-2 my-3 max-h-56 overflow-y-auto pr-1">
          {(feeds.snapshot?.items ?? []).length === 0 ? (
            <div className="py-8 text-center text-xs text-fg-subtle">
              还没有订阅动态。在「工作区 → 设置与同步」添加 RSS 或 GitHub 仓库。
            </div>
          ) : (
            (feeds.snapshot?.items ?? []).slice(0, 8).map((item) => (
              <button
                key={item.id}
                onClick={() => void openFeedLink(item.link)}
                className="w-full text-left p-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-line-subtle hover:border-line transition-colors flex items-start gap-2"
              >
                <span className="text-fg-subtle shrink-0 mt-0.5">
                  {item.source.toLowerCase().includes("github") ? (
                    <GitBranch className="w-3.5 h-3.5" />
                  ) : (
                    <Rss className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-fg-strong line-clamp-2">{item.title}</span>
                  <span className="block text-[10px] text-fg-subtle mt-0.5">
                    {item.source}
                    {item.publishedAt
                      ? ` · ${new Date(item.publishedAt).toLocaleDateString("zh-CN")}`
                      : ""}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>

        <div className="pt-2 text-[11px] text-fg-subtle">
          支持 RSS / Atom 与 GitHub Releases，10 分钟缓存
        </div>
      </>
    ),
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-fg-subtle">拖动卡片左上角手柄可调整顺序，布局会保存到本地数据库</p>
        <div className="relative">
          <button
            onClick={() => setLayoutOpen((open) => !open)}
            className="px-3 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong text-xs font-medium active:scale-95 transition-all inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            布局
          </button>

          {layoutOpen && (
            <div className="absolute right-0 mt-2 z-40 w-56 glass-panel rounded-2xl p-3 border border-line shadow-xl">
              <div className="text-[10px] uppercase tracking-wider text-fg-subtle px-1 pb-2">
                显示模块
              </div>
              <div className="space-y-1">
                {DEFAULT_ORDER.map((id) => (
                  <label
                    key={id}
                    className="flex items-center gap-2.5 px-1 py-1.5 rounded-lg hover:bg-surface-1 cursor-pointer text-xs text-fg"
                  >
                    <input
                      type="checkbox"
                      checked={!layout.hidden.includes(id)}
                      onChange={() => toggleWidget(id)}
                      className="accent-blue-500"
                    />
                    {WIDGET_LABEL[id]}
                  </label>
                ))}
              </div>
              <button
                onClick={() => persist(normalizeLayout(null))}
                className="w-full mt-2 px-2 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-fg-muted text-[11px] transition-colors"
              >
                恢复默认布局
              </button>
            </div>
          )}
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={visibleOrder} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {visibleOrder.map((id, index) => (
              <SortableWidget
                key={id}
                id={id}
                span={WIDGET_SPAN[id]}
                cardClassName={WIDGET_CARD[id]}
                delay={index * 0.04}
              >
                {widgets[id]}
              </SortableWidget>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
