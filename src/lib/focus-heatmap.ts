import { FocusDay } from "@/types/workbench";

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  focusSeconds: number;
  completedTasks: number;
  level: HeatLevel;
  /** 未来日期（本周尚未到来）不参与着色 */
  future: boolean;
}

function localDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  next.setHours(0, 0, 0, 0);
  return next;
}

/**
 * 生成 GitHub 风格热力图网格（12 周 × 7 天，周一开头）。
 * 综合分 = 专注小时数 + 完成任务数，便于两类推进合并成同一张图。
 */
export function buildHeatmapCells(
  stats: FocusDay[],
  weeks = 12,
  now: Date = new Date()
): HeatmapCell[] {
  const byDate = new Map(stats.map((item) => [item.date, item]));
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const weekday = (today.getDay() + 6) % 7; // 周一 = 0
  const weekStart = addDays(today, -weekday);
  const gridStart = addDays(weekStart, -(weeks - 1) * 7);

  const cells: HeatmapCell[] = [];
  for (let index = 0; index < weeks * 7; index += 1) {
    const date = addDays(gridStart, index);
    const key = localDate(date);
    const stat = byDate.get(key);
    const focusSeconds = stat?.focusSeconds ?? 0;
    const completedTasks = stat?.completedTasks ?? 0;
    const score = focusSeconds / 1800 + completedTasks;

    const level: HeatLevel =
      score <= 0 ? 0 : score < 2 ? 1 : score < 4 ? 2 : score < 8 ? 3 : 4;

    cells.push({
      date: key,
      focusSeconds,
      completedTasks,
      level,
      future: date.getTime() > today.getTime(),
    });
  }

  return cells;
}

export const HEAT_LEVEL_CLASS: Record<HeatLevel, string> = {
  0: "bg-surface-2",
  1: "bg-emerald-500/25",
  2: "bg-emerald-500/45",
  3: "bg-emerald-500/70",
  4: "bg-emerald-400",
};
