"use client";

import { useCallback, useState } from "react";
import { ApiResponse, Bookmark } from "@/types/workbench";
import { ShowToast } from "./types";

export function useBookmarks(initial: Bookmark[], showToast: ShowToast) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initial);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/bookmarks");
      const json: ApiResponse<Bookmark[]> = await res.json();
      if (json.success) setBookmarks(json.data ?? []);
    } catch {
      showToast("加载书签失败", "error");
    }
  }, [showToast]);

  const openBookmark = useCallback(async (bm: Bookmark) => {
    window.open(bm.url, "_blank");
    try {
      await fetch("/api/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bm.id, action: "click" }),
      });
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bm.id ? { ...b, clicks: b.clicks + 1 } : b))
      );
    } catch {
      // 点击统计失败不影响打开网址
    }
  }, []);

  const addBookmark = useCallback(
    async (data: { title: string; url: string; category: string }) => {
      try {
        const res = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json: ApiResponse<Bookmark> = await res.json();
        if (json.success && json.data) {
          setBookmarks((prev) => [json.data!, ...prev]);
          showToast("已成功添加书签 🌟");
        } else {
          showToast(json.error || "添加书签失败", "error");
        }
      } catch {
        showToast("添加书签失败", "error");
      }
    },
    [showToast]
  );

  const deleteBookmark = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/bookmarks?id=${id}`, { method: "DELETE" });
        const json: ApiResponse = await res.json();
        if (json.success) {
          setBookmarks((prev) => prev.filter((b) => b.id !== id));
          showToast("书签已移除");
        }
      } catch {
        showToast("删除失败", "error");
      }
    },
    [showToast]
  );

  return { bookmarks, reload, openBookmark, addBookmark, deleteBookmark };
}
