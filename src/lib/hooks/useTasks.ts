"use client";

import { useCallback, useState } from "react";
import { NewTaskInput, Task } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useTasks(initial: Task[], showToast: ShowToast) {
  const [tasks, setTasks] = useState<Task[]>(initial);

  const reload = useCallback(async () => {
    try {
      setTasks(await getDataAdapter().tasks.list());
    } catch (error) {
      showToast(errorMessage(error, "加载任务失败"), "error");
    }
  }, [showToast]);

  const addTask = useCallback(
    async (data: NewTaskInput) => {
      try {
        const created = await getDataAdapter().tasks.create(data);
        setTasks((prev) => [created, ...prev]);
        showToast("新建任务成功 🎯");
      } catch (error) {
        showToast(errorMessage(error, "创建任务失败"), "error");
      }
    },
    [showToast]
  );

  const updateTask = useCallback(
    async (data: Partial<Task> & { id: number }) => {
      try {
        const updated = await getDataAdapter().tasks.update(data);
        setTasks((prev) => prev.map((t) => (t.id === data.id ? updated : t)));
        showToast("任务已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新任务失败"), "error");
      }
    },
    [showToast]
  );

  const deleteTask = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().tasks.remove(id);
        setTasks((prev) => prev.filter((t) => t.id !== id));
        showToast("任务已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Task[]) => setTasks(next), []);

  return { tasks, reload, replace, addTask, updateTask, deleteTask };
}
