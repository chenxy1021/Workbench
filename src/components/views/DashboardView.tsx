"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Radio,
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
  "tasks",
  "social-data",
  "feeds",
  "note",
  "task-status",
  "message-channels",
];

const WIDGET_LABEL: Record<DashboardWidgetId, string> = {
  tasks: "待办",
  "social-data": "数据看板",
  feeds: "技术动态",
  note: "笔记",
  "task-status": "任务状态",
  "message-channels": "消息渠道状态",
};

const WIDGET_SPAN: Record<DashboardWidgetId, string> = {
  tasks: "md:col-span-6",
  "social-data": "md:col-span-6",
  feeds: "md:col-span-6",
  note: "md:col-span-6",
  "task-status": "md:col-span-6",
  "message-channels": "md:col-span-6",
};

const WIDGET_CARD: Record<DashboardWidgetId, string> = {
  tasks: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "social-data": "glass-card rounded-3xl p-6 flex flex-col justify-between",
  feeds: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  note: "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "task-status": "glass-card rounded-3xl p-6 flex flex-col justify-between",
  "message-channels": "glass-card rounded-3xl p-6 flex flex-col justify-between",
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

    "message-channels": (
      <>
        <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Radio className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-fg-strong">消息渠道状态</h3>
          </div>
          <button
            onClick={() => onNavigateTab("automations")}
            className="text-[10px] text-fg-subtle hover:text-fg-strong"
          >
            监测中心 →
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 my-3">
          {[
            { name: "Telegram Bot", status: "在线", ok: true },
            { name: "Discord Webhook", status: "在线", ok: true },
            { name: "飞书 / 企微通知", status: "在线", ok: true },
            { name: "邮件 / SMTP", status: "待配置", ok: false },
          ].map((ch) => (
            <div
              key={ch.name}
              className="p-2.5 rounded-xl bg-surface-1 border border-line-subtle flex items-center justify-between gap-2"
            >
              <span className="text-[11px] text-fg-strong truncate">{ch.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                  ch.ok
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-surface-2 text-fg-subtle"
                }`}
              >
                {ch.status}
              </span>
            </div>
          ))}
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
