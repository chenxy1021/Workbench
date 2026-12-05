"use client";

import { useCallback, useState } from "react";
import { NewNoteInput, Note } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useNotes(initial: Note[], showToast: ShowToast) {
  const [notes, setNotes] = useState<Note[]>(initial);

  const reload = useCallback(async () => {
    try {
      setNotes(await getDataAdapter().notes.list());
    } catch (error) {
      showToast(errorMessage(error, "加载笔记失败"), "error");
    }
  }, [showToast]);

  const addNote = useCallback(
    async (data: NewNoteInput) => {
      try {
        const created = await getDataAdapter().notes.create(data);
        setNotes((prev) => [created, ...prev]);
        showToast("笔记已保存 📝");
      } catch (error) {
        showToast(errorMessage(error, "保存笔记失败"), "error");
      }
    },
    [showToast]
  );

  const updateNote = useCallback(
    async (data: Partial<Note> & { id: number }) => {
      try {
        const updated = await getDataAdapter().notes.update(data);
        setNotes((prev) => prev.map((n) => (n.id === data.id ? updated : n)));
        showToast("笔记已更新");
      } catch (error) {
        showToast(errorMessage(error, "更新笔记失败"), "error");
      }
    },
    [showToast]
  );

  const deleteNote = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().notes.remove(id);
        setNotes((prev) => prev.filter((n) => n.id !== id));
        showToast("笔记已删除");
      } catch (error) {
        showToast(errorMessage(error, "删除失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Note[]) => setNotes(next), []);

  return { notes, reload, replace, addNote, updateNote, deleteNote };
}
