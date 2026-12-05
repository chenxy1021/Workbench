import { dbService } from "./db";
import { InboxItem, InboxKind, InboxTarget } from "@/types/workbench";

/** 快速收件箱：自动识别链接 / 代码 / 纯文本 */
export function detectInboxKind(raw: string): InboxKind {
  const content = raw.trim();
  if (!content) return "text";

  // 整段就是一个链接（允许首尾空白）
  if (/^https?:\/\/\S+$/i.test(content)) return "link";

  const codeSignals = [
    /```/,
    /^\s{4}\S/m,
    /^\s*(?:const|let|var|function|class|import|export|def|fn|func|struct|impl|SELECT|curl|npm|pnpm|yarn|git)\b/m,
    /[{};]\s*$/m,
    /^\s*(?:\/\/|#|\/\*)/m,
  ];
  if (codeSignals.some((pattern) => pattern.test(content))) return "code";

  return "text";
}

function firstLine(content: string, limit = 80): string {
  const line = content
    .split("\n")
    .map((item) => item.trim())
    .find((item) => item.length > 0);
  return (line || "收件箱条目").slice(0, limit);
}

function extractUrl(content: string): string | null {
  const match = content.match(/https?:\/\/[^\s)]+/i);
  return match ? match[0] : null;
}

export interface InboxConversion {
  target: InboxTarget;
  id: number;
  title: string;
}

/** 把收件箱条目转换为书签 / 笔记 / 任务，成功后删除原条目 */
export function convertInboxItem(item: InboxItem, target: InboxTarget): InboxConversion {
  let conversion: InboxConversion;

  if (target === "bookmark") {
    const url = extractUrl(item.content);
    if (!url) throw new Error("该条目里没有可识别的链接");
    const title = item.kind === "link" ? new URL(url).hostname : firstLine(item.content);
    const bookmark = dbService.bookmarks.create({ title, url, category: "收件箱" });
    conversion = { target, id: bookmark.id, title: bookmark.title };
  } else if (target === "note") {
    const note = dbService.notes.create({
      title: firstLine(item.content),
      content: item.content,
      category: "收件箱",
      is_snippet: item.kind === "code" ? 1 : 0,
      language: "markdown",
    });
    conversion = { target, id: note.id, title: note.title };
  } else {
    const task = dbService.tasks.create({
      title: firstLine(item.content),
      description: item.content,
      status: "todo",
      priority: "medium",
      tags: "收件箱",
    });
    conversion = { target, id: task.id, title: task.title };
  }

  dbService.inbox.delete(item.id);
  return conversion;
}
