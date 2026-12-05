"use client";

import { useCallback, useState } from "react";
import { ApiResponse, NewNoteInput, Note } from "@/types/workbench";
import { ShowToast } from "./types";

export function useNotes(initial: Note[], showToast: ShowToast) {
  const [notes, setNotes] = useState<Note[]>(initial);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/notes");
      const json: ApiResponse<Note[]> = await res.json();
      if (json.success) setNotes(json.data ?? []);
    } catch {
      showToast("加载笔记失败", "error");
    }
  }, [showToast]);

  const addNote = useCallback(
    async (data: NewNoteInput) => {
      try {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<Note> = await res.json();
        if (json.success && json.data) {
          setNotes((prev) => [json.data!, ...prev]);
          showToast("笔记已保存 📝");
        } else {
          showToast(json.error || "保存笔记失败", "error");
        }
      } catch {
        showToast("保存笔记失败", "error");
      }
    },
    [showToast]
  );

  const updateNote = useCallback(
    async (data: Partial<Note> & { id: number }) => {
      try {
        const res = await fetch("/api/notes", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<Note> = await res.json();
        if (json.success && json.data) {
          setNotes((prev) => prev.map((n) => (n.id === data.id ? json.data! : n)));
          showToast("笔记已更新");
        } else {
          showToast(json.error || "更新笔记失败", "error");
        }
      } catch {
        showToast("更新笔记失败", "error");
      }
    },
    [showToast]
  );

  const deleteNote = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
        const json: ApiResponse = await res.json();
        if (json.success) {
          setNotes((prev) => prev.filter((n) => n.id !== id));
          showToast("笔记已删除");
        }
      } catch {
        showToast("删除失败", "error");
      }
    },
    [showToast]
  );

  return { notes, reload, addNote, updateNote, deleteNote };
}
