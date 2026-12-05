"use client";

import { useCallback, useState } from "react";
import { Bookmark, NewBookmarkInput } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";
import { errorMessage, ShowToast } from "./types";

export function useBookmarks(initial: Bookmark[], showToast: ShowToast) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initial);

  const reload = useCallback(async () => {
    try {
      setBookmarks(await getDataAdapter().bookmarks.list());
    } catch (error) {
      showToast(errorMessage(error, "加载书签失败"), "error");
    }
  }, [showToast]);

  const openBookmark = useCallback(async (bm: Bookmark) => {
    window.open(bm.url, "_blank");
    try {
      await getDataAdapter().bookmarks.click(bm.id);
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bm.id ? { ...b, clicks: b.clicks + 1 } : b))
      );
    } catch {
      // 点击统计失败不影响打开网址
    }
  }, []);

  const addBookmark = useCallback(
    async (data: NewBookmarkInput) => {
      try {
        const created = await getDataAdapter().bookmarks.create(data);
        setBookmarks((prev) => [created, ...prev]);
        showToast("已成功添加书签 🌟");
      } catch (error) {
        showToast(errorMessage(error, "添加书签失败"), "error");
      }
    },
    [showToast]
  );

  const deleteBookmark = useCallback(
    async (id: number) => {
      try {
        await getDataAdapter().bookmarks.remove(id);
        setBookmarks((prev) => prev.filter((b) => b.id !== id));
        showToast("书签已移除");
      } catch (error) {
        showToast(errorMessage(error, "删除失败"), "error");
      }
    },
    [showToast]
  );

  const replace = useCallback((next: Bookmark[]) => setBookmarks(next), []);

  return { bookmarks, reload, replace, openBookmark, addBookmark, deleteBookmark };
}
