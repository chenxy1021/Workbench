"use client";

import { useCallback, useState } from "react";
import { AIPrompt, ApiResponse, NewPromptInput } from "@/types/workbench";
import { ShowToast } from "./types";

export function usePrompts(initial: AIPrompt[], showToast: ShowToast) {
  const [prompts, setPrompts] = useState<AIPrompt[]>(initial);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/prompts");
      const json: ApiResponse<AIPrompt[]> = await res.json();
      if (json.success) setPrompts(json.data ?? []);
    } catch {
      showToast("加载提示词失败", "error");
    }
  }, [showToast]);

  const addPrompt = useCallback(
    async (data: NewPromptInput) => {
      try {
        const res = await fetch("/api/prompts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<AIPrompt> = await res.json();
        if (json.success && json.data) {
          setPrompts((prev) => [json.data!, ...prev]);
          showToast("已保存 Prompt 模板 🤖");
        } else {
          showToast(json.error || "保存失败", "error");
        }
      } catch {
        showToast("保存失败", "error");
      }
    },
    [showToast]
  );

  const deletePrompt = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/prompts?id=${id}`, { method: "DELETE" });
        const json: ApiResponse = await res.json();
        if (json.success) {
          setPrompts((prev) => prev.filter((p) => p.id !== id));
          showToast("Prompt 模板已删除");
        }
      } catch {
        showToast("删除失败", "error");
      }
    },
    [showToast]
  );

  return { prompts, reload, addPrompt, deletePrompt };
}
