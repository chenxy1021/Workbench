"use client";

import { useCallback, useState } from "react";
import { NewResourceInput, Resource } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useResources(initial: Resource[], showToast: ShowToast) {
  const [resources, setResources] = useState<Resource[]>(initial);

  const reload = useCallback(async () => {
    try {
      setResources(await getDataAdapter().resources.list());
    } catch (error) {
      showToast(errorMessage(error, "加载资源失败"), "error");
    }
  }, [showToast]);

  const create = useCallback(
    async (input: NewResourceInput) => {
      try {
        const created = await getDataAdapter().resources.create(input);
        setResources((prev) => [...prev, created]);
        showToast("已添加资源");
        return created;
      } catch (error) {
        showToast(errorMessage(error, "添加资源失败"), "error");
        return null;
      }
    },
    [showToast]
  );

  const update = useCallback(
    async (input: Partial<Resource> & { id: number }) => {
      try {
        const updated = await getDataAdapter().resources.update(input);
        setResources((prev) => prev.map((item) => (item.id === input.id ? updated : item)));
        showToast("资源已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新资源失败"), "error");
      }
    },
    [showToast]
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().resources.remove(id);
        setResources((prev) => prev.filter((item) => item.id !== id));
        showToast("资源已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除资源失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Resource[]) => setResources(next), []);

  return { resources, reload, replace, create, update, remove };
}
