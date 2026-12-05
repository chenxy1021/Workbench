"use client";

import { useCallback, useState } from "react";
import { Goal, NewGoalInput } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useGoals(initial: Goal[], showToast: ShowToast) {
  const [goals, setGoals] = useState<Goal[]>(initial);

  const reload = useCallback(async () => {
    try {
      setGoals(await getDataAdapter().goals.list());
    } catch (error) {
      showToast(errorMessage(error, "加载目标失败"), "error");
    }
  }, [showToast]);

  const create = useCallback(
    async (input: NewGoalInput) => {
      try {
        const created = await getDataAdapter().goals.create(input);
        setGoals((prev) => [...prev, created]);
        showToast("已添加目标");
      } catch (error) {
        showToast(errorMessage(error, "添加目标失败"), "error");
      }
    },
    [showToast]
  );

  const update = useCallback(
    async (input: Partial<Goal> & { id: number }) => {
      try {
        const updated = await getDataAdapter().goals.update(input);
        setGoals((prev) => prev.map((item) => (item.id === input.id ? updated : item)));
        showToast("目标已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新目标失败"), "error");
      }
    },
    [showToast]
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().goals.remove(id);
        setGoals((prev) => prev.filter((item) => item.id !== id));
        showToast("目标已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除目标失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Goal[]) => setGoals(next), []);

  return { goals, reload, replace, create, update, remove };
}
