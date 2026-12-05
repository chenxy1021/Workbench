import { ContentChannel, ContentEntry, Task } from "@/types/workbench";

/**
 * 轻量归类：只看标题与标签里的显式关键词，不做 AI 分类、不改写任务。
 * 顺序有意义：先判断视频，避免「头条视频」被算成两条。
 */
const RULES: { channel: ContentChannel; pattern: RegExp }[] = [
  { channel: "video", pattern: /(成片|视频|剪辑|vlog|短片)/i },
  { channel: "threads", pattern: /(threads|脆|串文)/i },
  { channel: "toutiao", pattern: /(头条|微头条|toutiao)/i },
];

export function classifyContent(task: Pick<Task, "title" | "tags">): ContentChannel | null {
  const haystack = `${task.title} ${task.tags ?? ""}`;
  return RULES.find((rule) => rule.pattern.test(haystack))?.channel ?? null;
}

function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function taskDateKey(task: Task): string | null {
  if (task.status === "done" && task.completed_at) {
    const parsed = new Date(task.completed_at.replace(" ", "T"));
    if (!Number.isNaN(parsed.getTime())) return localDateKey(parsed);
  }
  if (task.pinned_date) return task.pinned_date.slice(0, 10);
  if (task.due_date) return task.due_date.slice(0, 10);
  return null;
}

/**
 * 按自然日聚合内容任务；date 取 pinned_date / due_date / 完成日期。
 * 没有日期或没有内容关键词的任务不进入日历。
 */
export function buildContentCalendar(
  tasks: Task[],
  month: string
): Record<string, ContentEntry[]> {
  const days: Record<string, ContentEntry[]> = {};

  for (const task of tasks) {
    const channel = classifyContent(task);
    if (!channel) continue;
    const date = taskDateKey(task);
    if (!date || !date.startsWith(month)) continue;

    (days[date] ??= []).push({
      taskId: task.id,
      title: task.title,
      channel,
      date,
      status: task.status,
    });
  }

  for (const entries of Object.values(days)) {
    entries.sort((a, b) => a.channel.localeCompare(b.channel) || a.title.localeCompare(b.title));
  }
  return days;
}

export const CONTENT_CHANNEL_LABELS: Record<ContentChannel, string> = {
  toutiao: "头条",
  threads: "Threads",
  video: "成片",
};

export const CONTENT_CHANNEL_TONES: Record<ContentChannel, string> = {
  toutiao: "bg-red-500/15 text-red-300 border-red-500/30",
  threads: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  video: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
};
