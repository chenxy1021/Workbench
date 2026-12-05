"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import {
  buildContentCalendar,
  CONTENT_CHANNEL_LABELS,
  CONTENT_CHANNEL_TONES,
} from "@/lib/content-calendar";
import { ContentChannel, DetailItem, Task } from "@/types/workbench";

interface ContentCalendarViewProps {
  tasks: Task[];
  onOpenDetail?: (item: DetailItem) => void;
}

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function todayKey(): string {
  return `${monthKey(new Date())}-${String(new Date().getDate()).padStart(2, "0")}`;
}

export function ContentCalendarView({ tasks, onOpenDetail }: ContentCalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const month = monthKey(cursor);
  const calendar = useMemo(() => buildContentCalendar(tasks, month), [tasks, month]);

  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const today = todayKey();

  const totals: Record<ContentChannel, number> = useMemo(() => {
    const result: Record<ContentChannel, number> = { toutiao: 0, threads: 0, video: 0 };
    for (const entries of Object.values(calendar)) {
      for (const entry of entries) result[entry.channel] += 1;
    }
    return result;
  }, [calendar]);

  const move = (delta: number) => {
    setCursor(new Date(year, monthIndex + delta, 1));
  };

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_value, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="space-y-5 pb-24">
      <div className="glass-card p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">内容日历</h2>
            <p className="text-xs text-fg-muted">
              按任务标题 / 标签里的「头条 · Threads · 成片」关键词归类，不会自动改任务
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => move(-1)}
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-fg-muted"
            aria-label="上个月"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="num-tabular text-xs text-fg-strong min-w-24 text-center font-medium">
            {year} 年 {monthIndex + 1} 月
          </span>
          <button
            onClick={() => move(1)}
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-fg-muted"
            aria-label="下个月"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {(Object.keys(CONTENT_CHANNEL_LABELS) as ContentChannel[]).map((channel) => (
          <span
            key={channel}
            className={`px-2.5 py-1 rounded-full border ${CONTENT_CHANNEL_TONES[channel]}`}
          >
            {CONTENT_CHANNEL_LABELS[channel]} · {totals[channel]}
          </span>
        ))}
      </div>

      <div className="glass-card rounded-3xl p-3 sm:p-4 overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-[11px] text-fg-subtle text-center">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {cells.map((day, index) => {
              if (day === null) {
                return <div key={`blank-${index}`} className="min-h-24 rounded-xl bg-surface-1/30" />;
              }
              const date = `${month}-${String(day).padStart(2, "0")}`;
              const entries = calendar[date] ?? [];
              const isToday = date === today;
              return (
                <div
                  key={date}
                  className={`min-h-24 rounded-xl border p-2 space-y-1 ${
                    isToday
                      ? "border-blue-500/40 bg-blue-500/5"
                      : "border-line-subtle bg-surface-1/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`num-tabular text-[11px] ${
                        isToday ? "text-blue-300 font-semibold" : "text-fg-subtle"
                      }`}
                    >
                      {day}
                    </span>
                    {entries.length > 0 && (
                      <span className="text-[9px] text-fg-faint">{entries.length}</span>
                    )}
                  </div>
                  {entries.map((entry) => (
                    <button
                      key={`${entry.taskId}-${entry.channel}`}
                      onClick={() => {
                        const task = tasks.find((item) => item.id === entry.taskId);
                        if (task) onOpenDetail?.({ kind: "task", item: task });
                      }}
                      className={`w-full text-left text-[10px] px-1.5 py-1 rounded-md border truncate transition-opacity hover:opacity-80 ${CONTENT_CHANNEL_TONES[entry.channel]}`}
                      title={entry.title}
                    >
                      {CONTENT_CHANNEL_LABELS[entry.channel]} · {entry.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-fg-subtle">
        约会有日期（钉为今日 / 截止 / 完成日期）的内容任务才会出现在这里；没有匹配到关键词的任务不会显示。
      </p>
    </div>
  );
}
