import { describe, expect, it } from "vitest";
import { buildHeatmapCells } from "@/lib/focus-heatmap";

// 2024-01-10 是周三，便于验证“周一开头”的对齐
const NOW = new Date(2024, 0, 10, 15, 30);

describe("buildHeatmapCells", () => {
  it("固定生成 84 格，首格是 11 周前的周一", () => {
    const cells = buildHeatmapCells([], 12, NOW);

    expect(cells).toHaveLength(84);
    expect(cells[0].date).toBe("2023-10-23");
    expect(new Date(`${cells[0].date}T00:00:00`).getDay()).toBe(1);
  });

  it("最后一格是本周日，今天之后的日期标记为 future", () => {
    const cells = buildHeatmapCells([], 12, NOW);

    expect(cells[83].date).toBe("2024-01-14");
    expect(cells.find((cell) => cell.date === "2024-01-10")?.future).toBe(false);
    expect(cells.find((cell) => cell.date === "2024-01-11")?.future).toBe(true);
    expect(cells.filter((cell) => cell.future)).toHaveLength(4);
  });

  it("合并专注时长与完成任务数着色", () => {
    const cells = buildHeatmapCells(
      [
        { date: "2024-01-08", focusSeconds: 0, completedTasks: 0 },
        { date: "2024-01-09", focusSeconds: 900, completedTasks: 0 },
        { date: "2024-01-10", focusSeconds: 3600, completedTasks: 0 },
        { date: "2024-01-05", focusSeconds: 0, completedTasks: 9 },
      ],
      12,
      NOW
    );

    const level = (date: string) => cells.find((cell) => cell.date === date)?.level;
    expect(level("2024-01-08")).toBe(0);
    expect(level("2024-01-09")).toBe(1);
    expect(level("2024-01-10")).toBe(2);
    expect(level("2024-01-05")).toBe(4);
    expect(cells.find((cell) => cell.date === "2024-01-10")?.focusSeconds).toBe(3600);
  });
});
