"use client";

import { useCallback, useState } from "react";
import { Automation, NewAutomationInput } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useAutomations(initial: Automation[], showToast: ShowToast) {
  const [automations, setAutomations] = useState<Automation[]>(initial);

  const reload = useCallback(async () => {
    try {
      setAutomations(await getDataAdapter().automations.list());
    } catch (error) {
      showToast(errorMessage(error, "加载自动化状态失败"), "error");
    }
  }, [showToast]);

  const create = useCallback(
    async (input: NewAutomationInput) => {
      try {
        const created = await getDataAdapter().automations.create(input);
        setAutomations((prev) => [...prev, created]);
        showToast("已添加自动化监控");
      } catch (error) {
        showToast(errorMessage(error, "添加自动化失败"), "error");
      }
    },
    [showToast]
  );

  const update = useCallback(
    async (input: Partial<Automation> & { id: number }) => {
      try {
        const updated = await getDataAdapter().automations.update(input);
        setAutomations((prev) => prev.map((item) => (item.id === input.id ? updated : item)));
        // 探针 / 暂停状态变化后重新计算健康灯
        void reload();
        showToast("自动化已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新自动化失败"), "error");
      }
    },
    [reload, showToast]
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().automations.remove(id);
        setAutomations((prev) => prev.filter((item) => item.id !== id));
        showToast("已移除自动化监控");
      } catch (error) {
        showToast(errorMessage(error, "删除自动化失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Automation[]) => setAutomations(next), []);

  return { automations, reload, replace, create, update, remove };
}
