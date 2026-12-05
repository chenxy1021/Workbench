"use client";

import { useCallback, useState } from "react";
import { AIPrompt, NewPromptInput } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function usePrompts(initial: AIPrompt[], showToast: ShowToast) {
  const [prompts, setPrompts] = useState<AIPrompt[]>(initial);

  const reload = useCallback(async () => {
    try {
      setPrompts(await getDataAdapter().prompts.list());
    } catch (error) {
      showToast(errorMessage(error, "加载提示词失败"), "error");
    }
  }, [showToast]);

  const addPrompt = useCallback(
    async (data: NewPromptInput) => {
      try {
        const created = await getDataAdapter().prompts.create(data);
        setPrompts((prev) => [created, ...prev]);
        showToast("已保存 Prompt 模板 🤖");
      } catch (error) {
        showToast(errorMessage(error, "保存失败"), "error");
      }
    },
    [showToast]
  );

  const deletePrompt = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().prompts.remove(id);
        setPrompts((prev) => prev.filter((p) => p.id !== id));
        showToast("Prompt 模板已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: AIPrompt[]) => setPrompts(next), []);

  return { prompts, reload, replace, addPrompt, deletePrompt };
}
