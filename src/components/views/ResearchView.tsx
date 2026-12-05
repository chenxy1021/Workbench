"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Plus, Trash2, ExternalLink, Search } from "lucide-react";
import { NewResearchInput, ResearchItem, ResearchVerdict } from "@/types/workbench";

type NotifyType = "success" | "error" | "info";

interface ResearchViewProps {
  research: ResearchItem[];
  onCreate: (input: NewResearchInput) => void | Promise<unknown>;
  onUpdate: (input: Partial<ResearchItem> & { id: number }) => void | Promise<void>;
  onRemove: (id: number) => void | Promise<void>;
  onNotify?: (text: string, type?: NotifyType) => void;
}

const VERDICTS: { id: ResearchVerdict; label: string; tone: string }[] = [
  { id: "pending", label: "待定", tone: "bg-surface-2 text-fg-muted border-line-subtle" },
  { id: "followup", label: "跟进", tone: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
  { id: "decided", label: "已决", tone: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { id: "dropped", label: "放弃", tone: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30" },
];

const VERDICT_MAP = new Map(VERDICTS.map((item) => [item.id, item]));

export function ResearchView({
  research,
  onCreate,
  onUpdate,
  onRemove,
  onNotify,
}: ResearchViewProps) {
  const [filter, setFilter] = useState<ResearchVerdict | "all">("all");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [question, setQuestion] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [conclusion, setConclusion] = useState("");
  const [verdict, setVerdict] = useState<ResearchVerdict>("pending");
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const visible = useMemo(
    () =>
      research.filter((item) => {
        if (filter !== "all" && item.verdict !== filter) return false;
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          item.question.toLowerCase().includes(q) ||
          item.conclusion.toLowerCase().includes(q) ||
          item.source_url.toLowerCase().includes(q)
        );
      }),
    [research, filter, query]
  );

  const counts = useMemo(() => {
    const map = new Map<ResearchVerdict, number>();
    for (const item of research) map.set(item.verdict, (map.get(item.verdict) ?? 0) + 1);
    return map;
  }, [research]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!question.trim()) return;
    await onCreate({
      question: question.trim(),
      source_url: sourceUrl.trim(),
      conclusion: conclusion.trim(),
      verdict,
    });
    setQuestion("");
    setSourceUrl("");
    setConclusion("");
    setVerdict("pending");
    setShowForm(false);
  };

  const saveConclusion = (item: ResearchItem) => {
    const value = drafts[item.id];
    if (value === undefined) return;
    void onUpdate({ id: item.id, conclusion: value.trim() });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">调研</h2>
            <p className="text-xs text-fg-muted">问题 · 来源 · 结论 · verdict；先记录，再决策</p>
          </div>
        </div>
        <button
          onClick={() => setShowForm((prev) => !prev)}
          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium active:scale-95 transition-all flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          记一条
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="glass-card rounded-2xl p-4 space-y-3">
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="要回答的问题"
            required
            className="w-full bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <input
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="来源链接（可选，http/https）"
            className="w-full bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500"
          />
          <textarea
            value={conclusion}
            onChange={(event) => setConclusion(event.target.value)}
            placeholder="结论（可先留空）"
            rows={2}
            className="w-full bg-surface-1 border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none focus:border-blue-500 resize-none"
          />
          <div className="flex items-center justify-between gap-3">
            <select
              value={verdict}
              onChange={(event) => setVerdict(event.target.value as ResearchVerdict)}
              className="bg-surface-solid border border-line rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
            >
              {VERDICTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
            >
              保存
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilter("all")}
          className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
            filter === "all" ? "bg-surface-3 text-fg-strong border-line-strong" : "bg-surface-1 text-fg-muted border-line-subtle"
          }`}
        >
          全部 {research.length}
        </button>
        {VERDICTS.map((item) => (
          <button
            key={item.id}
            onClick={() => setFilter(item.id)}
            className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
              filter === item.id ? item.tone : "bg-surface-1 text-fg-muted border-line-subtle"
            }`}
          >
            {item.label} {counts.get(item.id) ?? 0}
          </button>
        ))}
        <div className="ml-auto relative">
          <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索问题 / 结论"
            className="bg-surface-1 border border-line rounded-full pl-7 pr-3 py-1 text-[11px] text-fg-strong outline-none focus:border-blue-500 w-44"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        {visible.map((item) => {
          const meta = VERDICT_MAP.get(item.verdict) ?? VERDICTS[0];
          return (
            <div key={item.id} className="glass-card rounded-2xl p-4 space-y-2 group">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-xs font-semibold text-fg-strong flex-1">{item.question}</h3>
                <select
                  value={item.verdict}
                  onChange={(event) =>
                    void onUpdate({
                      id: item.id,
                      verdict: event.target.value as ResearchVerdict,
                    })
                  }
                  className={`text-[10px] px-2 py-0.5 rounded-full border outline-none ${meta.tone}`}
                >
                  {VERDICTS.map((verdictItem) => (
                    <option key={verdictItem.id} value={verdictItem.id}>
                      {verdictItem.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void onRemove(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-fg-subtle">
                {item.source_url ? (
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 truncate max-w-[24rem]"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    {item.source_url}
                  </a>
                ) : (
                  <span>无来源链接</span>
                )}
                <span className="ml-auto font-mono">
                  {new Date(item.updated_at).toLocaleDateString("zh-CN")}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  value={drafts[item.id] ?? item.conclusion}
                  onChange={(event) =>
                    setDrafts((prev) => ({ ...prev, [item.id]: event.target.value }))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      saveConclusion(item);
                    }
                  }}
                  placeholder="补一句结论，回车保存"
                  className="flex-1 bg-surface-1 border border-line-subtle focus:border-blue-500 rounded-lg px-2.5 py-1.5 text-[11px] text-fg-strong outline-none"
                />
                <button
                  onClick={() => saveConclusion(item)}
                  disabled={drafts[item.id] === undefined}
                  className="text-[10px] px-2.5 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 disabled:opacity-40 text-fg-muted hover:text-fg-strong"
                >
                  保存
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="text-xs text-fg-subtle text-center py-12">
          {research.length === 0 ? "还没有调研记录，点「记一条」或 ⌘K 输入内容。" : "没有匹配的记录。"}
        </p>
      )}

      {onNotify && (
        <p className="text-[11px] text-fg-subtle px-2">
          浏览器历史导入建议：只生成候选、勾选确认后才入库；当前先提供手动记录与 ⌘K 快捷记录。
        </p>
      )}
    </div>
  );
}
