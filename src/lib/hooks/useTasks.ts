"use client";

import { useCallback, useState } from "react";
import { ApiResponse, NewTaskInput, Task } from "@/types/workbench";
import { ShowToast } from "./types";

export function useTasks(initial: Task[], showToast: ShowToast) {
  const [tasks, setTasks] = useState<Task[]>(initial);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      const json: ApiResponse<Task[]> = await res.json();
      if (json.success) setTasks(json.data ?? []);
    } catch {
      showToast("加载任务失败", "error");
    }
  }, [showToast]);

  const addTask = useCallback(
    async (data: NewTaskInput) => {
      try {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<Task> = await res.json();
        if (json.success && json.data) {
          setTasks((prev) => [json.data!, ...prev]);
          showToast("新建任务成功 🎯");
        } else {
          showToast(json.error || "创建任务失败", "error");
        }
      } catch {
        showToast("创建任务失败", "error");
      }
    },
    [showToast]
  );

  const updateTask = useCallback(
    async (data: Partial<Task> & { id: number }) => {
      try {
        const res = await fetch("/api/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<Task> = await res.json();
        if (json.success && json.data) {
          setTasks((prev) => prev.map((t) => (t.id === data.id ? json.data! : t)));
          showToast("任务已更新");
        } else {
          showToast(json.error || "更新任务失败", "error");
        }
      } catch {
        showToast("更新任务失败", "error");
      }
    },
    [showToast]
  );

  const deleteTask = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
        const json: ApiResponse = await res.json();
        if (json.success) {
          setTasks((prev) => prev.filter((t) => t.id !== id));
          showToast("任务已删除");
        }
      } catch {
        showToast("删除失败", "error");
      }
    },
    [showToast]
  );

  return { tasks, reload, addTask, updateTask, deleteTask };
}
