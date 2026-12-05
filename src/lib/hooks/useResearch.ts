"use client";

import { useCallback, useState } from "react";
import { NewResearchInput, ResearchItem } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useResearch(initial: ResearchItem[], showToast: ShowToast) {
  const [research, setResearch] = useState<ResearchItem[]>(initial);

  const reload = useCallback(async () => {
    try {
      setResearch(await getDataAdapter().research.list());
    } catch (error) {
      showToast(errorMessage(error, "加载调研失败"), "error");
    }
  }, [showToast]);

  const create = useCallback(
    async (input: NewResearchInput) => {
      try {
        const created = await getDataAdapter().research.create(input);
        setResearch((prev) => [created, ...prev]);
        showToast("已记录一条调研");
        return created;
      } catch (error) {
        showToast(errorMessage(error, "记录调研失败"), "error");
        return null;
      }
    },
    [showToast]
  );

  const update = useCallback(
    async (input: Partial<ResearchItem> & { id: number }) => {
      try {
        const updated = await getDataAdapter().research.update(input);
        setResearch((prev) => prev.map((item) => (item.id === input.id ? updated : item)));
        showToast("调研已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新调研失败"), "error");
      }
    },
    [showToast]
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().research.remove(id);
        setResearch((prev) => prev.filter((item) => item.id !== id));
        showToast("调研已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除调研失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: ResearchItem[]) => setResearch(next), []);

  return { research, reload, replace, create, update, remove };
}
