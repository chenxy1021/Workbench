"use client";

import React, { useMemo, useState } from "react";
import {
  Sun,
  AlertTriangle,
  Clock,
  Pin,
  PinOff,
  ChevronDown,
  ChevronRight,
  Inbox,
  ArrowRight,
  CheckCircle2,
  Circle,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import {
  Automation,
  DetailItem,
  NavTab,
  Project,
  Resource,
  Task,
} from "@/types/workbench";
import { useInbox } from "@/lib/hooks/useInbox";
import { getExpiringResources } from "@/lib/resources";
import { errorMessage } from "@/lib/hooks/types";

type NotifyType = "success" | "error" | "info";

interface TodayViewProps {
  tasks: Task[];
  projects: Project[];
  automations: Automation[];
  resources: Resource[];
  onUpdateTask: (data: Partial<Task> & { id: number }) => void | Promise<void>;
  onUpdateProject: (data: Partial<Project> & { id: number }) => void | Promise<void>;
  onNavigateTab: (tab: NavTab) => void;
  onOpenDetail?: (item: DetailItem) => void;
  onNotify?: (text: string, type?: NotifyType) => void;
}

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, days: number): string {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return localDateKey(next);
}

function dueInfo(task: Task, today: string, tomorrow: string) {
  if (!task.due_date) return null;
  const due = task.due_date.slice(0, 10);
  if (due < today) return { text: "已逾期", tone: "text-red-400", overdue: true };
  if (due === today) return { text: "今天到期", tone: "text-amber-400", overdue: false };
  if (due === tomorrow) return { text: "明天到期", tone: "text-amber-300", overdue: false };
  return null;
}

export function TodayView({
  tasks,
  projects,
  automations,
  resources,
  onUpdateTask,
  onUpdateProject,
  onNavigateTab,
  onOpenDetail,
  onNotify,
}: TodayViewProps) {
  const today = localDateKey();
  const tomorrow = addDays(new Date(), 1);
  const inbox = useInbox();
  const [capture, setCapture] = useState("");
  const [showYesterday, setShowYesterday] = useState(false);
  const [nextStepDrafts, setNextStepDrafts] = useState<Record<number, string>>({});

  const pinned = useMemo(
    () => tasks.filter((task) => task.pinned_date === today),
    [tasks, today]
  );
  const activePinnedCount = pinned.filter((task) => task.status !== "done").length;

  const yesterdayUnfinished = useMemo(
    () =>
      tasks.filter(
        (task) =>
          Boolean(task.pinned_date) &&
          task.pinned_date! < today &&
          task.status !== "done"
      ),
    [tasks, today]
  );

  const dueTasks = useMemo(() => {
    return tasks
      .filter((task) => task.status !== "done")
      .map((task) => ({ task, due: dueInfo(task, today, tomorrow) }))
      .filter((entry) => entry.due !== null)
      .sort((a, b) => {
        const aDue = a.task.due_date || "";
        const bDue = b.task.due_date || "";
        return aDue.localeCompare(bDue);
      });
  }, [tasks, today, tomorrow]);

  const ambiguousProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          !project.next_step.trim() &&
          ["active", "wrapping", "stalled"].includes(project.status)
      ),
    [projects]
  );

  const automationAlerts = automations.filter(
    (item) => item.health === "red" || item.health === "yellow"
  );
  const expiring = getExpiringResources(resources);

  const pinTask = (task: Task) => {
    if (activePinnedCount >= 3 && task.pinned_date !== today) {
      onNotify?.("今日 3 件已满，先完成或取消一件再钉新的", "error");
      return;
    }
    void onUpdateTask({ id: task.id, pinned_date: today });
  };

  const completeTask = (task: Task) => {
    void onUpdateTask({ id: task.id, status: task.status === "done" ? "todo" : "done" });
  };

  const saveNextStep = (project: Project) => {
    const value = nextStepDrafts[project.id];
    if (value === undefined) return;
    void onUpdateProject({ id: project.id, next_step: value.trim() });
    setNextStepDrafts((prev) => {
      const next = { ...prev };
      delete next[project.id];
      return next;
    });
  };

  const submitCapture = async (event: React.FormEvent) => {
    event.preventDefault();
    const content = capture.trim();
    if (!content) return;
    try {
      await inbox.create(content);
      setCapture("");
      onNotify?.("已收进收件箱");
    } catch (error) {
      onNotify?.(errorMessage(error, "收进收件箱失败"), "error");
    }
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">今日</h2>
            <p className="text-xs text-fg-muted">
              {today} · 今日 3 件 {activePinnedCount}/3 · 打开 30 秒知道该干什么
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigateTab("dashboard")}
          className="px-3 py-1.5 rounded-xl bg-surface-1 hover:bg-surface-3 border border-line text-xs text-fg-muted hover:text-fg-strong active:scale-95 transition-all flex items-center gap-1.5 self-start sm:self-auto"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          仪表盘
        </button>
      </div>

      {(automationAlerts.length > 0 || expiring.length > 0) && (
        <div className="glass-card rounded-2xl px-4 py-3 space-y-2">
          {automationAlerts.length > 0 && (
            <button
              onClick={() => onNavigateTab("automations")}
              className="w-full flex items-center gap-2 text-left text-xs text-red-300 hover:text-red-200"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {automationAlerts.length} 条自动化异常：
                {automationAlerts
                  .slice(0, 3)
                  .map((item) => `${item.name}（${item.health === "red" ? "红" : "黄"}）`)
                  .join("、")}
              </span>
              <ArrowRight className="w-3 h-3 ml-auto" />
            </button>
          )}
          {expiring.length > 0 && (
            <button
              onClick={() => onNavigateTab("resources")}
              className="w-full flex items-center gap-2 text-left text-xs text-amber-300 hover:text-amber-200"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {expiring.length} 个资源 7 天内到期或已过期：
                {expiring.slice(0, 3).map((item) => item.name).join("、")}
              </span>
              <ArrowRight className="w-3 h-3 ml-auto" />
            </button>
          )}
        </div>
      )}

      <section className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-fg-strong flex items-center gap-2">
            <Pin className="w-4 h-4 text-amber-400" />
            今日 3 件
          </h3>
          <span className="text-[11px] text-fg-subtle">按自然日钉选，最多 3 件</span>
        </div>

        {pinned.length === 0 ? (
          <p className="text-xs text-fg-subtle py-3">
            还没钉今天的重点。在下方任务列表点 <Pin className="inline w-3 h-3" />，或从看板钉选。
          </p>
        ) : (
          <ul className="space-y-2">
            {pinned.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-1 border border-line-subtle group"
              >
                <button
                  onClick={() => completeTask(task)}
                  className="shrink-0 text-fg-muted hover:text-emerald-400"
                  title={task.status === "done" ? "标记未完成" : "完成"}
                >
                  {task.status === "done" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => onOpenDetail?.({ kind: "task", item: task })}
                  className={`text-left text-xs flex-1 truncate ${
                    task.status === "done" ? "line-through text-fg-subtle" : "text-fg-strong"
                  }`}
                >
                  {task.title}
                </button>
                <button
                  onClick={() => void onUpdateTask({ id: task.id, pinned_date: null })}
                  title="取消钉选"
                  className="opacity-0 group-hover:opacity-100 text-fg-subtle hover:text-fg p-1"
                >
                  <PinOff className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={submitCapture} className="mt-3 flex items-center gap-2">
          <Inbox className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
          <input
            value={capture}
            onChange={(event) => setCapture(event.target.value)}
            placeholder="一行速记，回车收进收件箱…"
            className="flex-1 bg-transparent border-b border-line-subtle focus:border-blue-500 py-1.5 text-xs text-fg-strong outline-none"
          />
          <button
            type="submit"
            disabled={!capture.trim()}
            className="text-[11px] px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 disabled:opacity-40 text-fg-muted hover:text-fg-strong transition-all"
          >
            收下
          </button>
        </form>
        {inbox.items.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {inbox.items.slice(0, 3).map((item) => (
              <span
                key={item.id}
                className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-subtle truncate max-w-[16rem]"
              >
                {item.content}
              </span>
            ))}
          </div>
        )}
      </section>

      {yesterdayUnfinished.length > 0 && (
        <section className="glass-card rounded-2xl p-4">
          <button
            onClick={() => setShowYesterday((prev) => !prev)}
            className="w-full flex items-center gap-2 text-xs text-fg-muted hover:text-fg-strong"
          >
            {showYesterday ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            昨日未完 {yesterdayUnfinished.length} 件
            <span className="text-fg-subtle">（不占今日名额）</span>
          </button>
          {showYesterday && (
            <ul className="mt-3 space-y-1.5">
              {yesterdayUnfinished.map((task) => (
                <li key={task.id} className="flex items-center gap-2 text-xs">
                  <button onClick={() => completeTask(task)} className="text-fg-muted hover:text-emerald-400">
                    <Circle className="w-3.5 h-3.5" />
                  </button>
                  <span className="flex-1 truncate text-fg">{task.title}</span>
                  <button
                    onClick={() => pinTask(task)}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 text-fg-muted hover:text-amber-300"
                  >
                    加入今日
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-semibold text-fg-strong flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-blue-400" />
          到期与逾期
        </h3>
        {dueTasks.length === 0 ? (
          <p className="text-xs text-fg-subtle">今天和明天没有到期任务。</p>
        ) : (
          <ul className="space-y-2">
            {dueTasks.map(({ task, due }) => (
              <li
                key={task.id}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border ${
                  due?.overdue
                    ? "bg-red-500/5 border-red-500/25"
                    : "bg-surface-1 border-line-subtle"
                }`}
              >
                <button onClick={() => completeTask(task)} className="text-fg-muted hover:text-emerald-400">
                  <Circle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenDetail?.({ kind: "task", item: task })}
                  className="text-left text-xs flex-1 truncate text-fg-strong"
                >
                  {task.title}
                </button>
                <span className={`text-[10px] ${due?.tone}`}>{due?.text}</span>
                <button
                  onClick={() => pinTask(task)}
                  title="钉为今日 3 件"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-fg-subtle hover:text-amber-300"
                >
                  <Pin className="w-3 h-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-fg-strong flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            待明确项目
          </h3>
          <span className="text-[11px] text-fg-subtle">没有下一步的项目不进工作台</span>
        </div>
        {ambiguousProjects.length === 0 ? (
          <p className="text-xs text-fg-subtle">所有在建项目都有明确的下一步。</p>
        ) : (
          <ul className="space-y-2">
            {ambiguousProjects.map((project) => (
              <li key={project.id} className="p-2.5 rounded-xl bg-surface-1 border border-line-subtle">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-medium text-fg-strong truncate">{project.name}</span>
                  <button
                    onClick={() => onNavigateTab("projects")}
                    className="text-[10px] text-fg-subtle hover:text-blue-300"
                  >
                    打开项目
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={nextStepDrafts[project.id] ?? ""}
                    onChange={(event) =>
                      setNextStepDrafts((prev) => ({ ...prev, [project.id]: event.target.value }))
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        saveNextStep(project);
                      }
                    }}
                    placeholder="补一句下一步，回车保存"
                    className="flex-1 bg-surface-2 border border-line-subtle focus:border-blue-500 rounded-lg px-2.5 py-1.5 text-[11px] text-fg-strong outline-none"
                  />
                  <button
                    onClick={() => saveNextStep(project)}
                    disabled={!nextStepDrafts[project.id]?.trim()}
                    className="text-[10px] px-2.5 py-1.5 rounded-lg bg-blue-600/80 hover:bg-blue-500 disabled:opacity-40 text-white"
                  >
                    保存
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}
