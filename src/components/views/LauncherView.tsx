"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Compass,
  Plus,
  ExternalLink,
  Trash2,
  Search,
  Flame,
  PanelRight,
} from "lucide-react";
import { Bookmark, DetailItem } from "@/types/workbench";

interface LauncherViewProps {
  bookmarks: Bookmark[];
  onOpenBookmark: (bm: Bookmark) => void;
  onAddBookmark: (data: { title: string; url: string; category: string }) => void;
  onDeleteBookmark: (id: number) => void;
  onOpenDetail?: (item: DetailItem) => void;
}

export function LauncherView({
  bookmarks,
  onOpenBookmark,
  onAddBookmark,
  onDeleteBookmark,
  onOpenDetail,
}: LauncherViewProps) {
  const [selectedCategory, setSelectedCategory] = useState("全部");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newCategory, setNewCategory] = useState("开发");

  const categories = ["全部", ...Array.from(new Set(bookmarks.map((b) => b.category || "常用")))];

  const filtered = bookmarks.filter((bm) => {
    const matchesCategory = selectedCategory === "全部" || bm.category === selectedCategory;
    const matchesSearch =
      bm.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bm.url.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;

    let formattedUrl = newUrl.trim();
    if (!formattedUrl.startsWith("http://") && !formattedUrl.startsWith("https://")) {
      formattedUrl = `https://${formattedUrl}`;
    }

    onAddBookmark({
      title: newTitle.trim(),
      url: formattedUrl,
      category: newCategory.trim() || "常用",
    });

    setNewTitle("");
    setNewUrl("");
    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card p-5 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-fg-strong">快捷启动台与导航</h2>
            <p className="text-xs text-fg-muted">分类整理常用开发工具、社区与高频访问网站</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索书签或网址……"
              className="w-full bg-surface-1 border border-line-subtle focus:border-line-strong rounded-xl pl-9 pr-3 py-1.5 text-xs text-fg-strong placeholder:text-fg-subtle outline-none transition-all"
            />
          </div>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>添加书签</span>
          </button>
        </div>
      </div>

      {/* Category Pills Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium active:scale-95 transition-all shrink-0 ${
                isSelected
                  ? "bg-surface-3 text-fg-strong border border-line-strong shadow-sm"
                  : "bg-surface-1 text-fg-muted hover:text-fg border border-line-subtle"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Bookmarks Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((bm, index) => (
          <motion.div
            key={bm.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: index * 0.02 }}
            className="group glass-card rounded-2xl p-4 flex flex-col justify-between h-32 relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-surface-2 group-hover:bg-blue-500/20 text-fg group-hover:text-blue-300 flex items-center justify-center font-bold text-sm border border-line shrink-0 transition-colors">
                  {bm.title.slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-fg-strong group-hover:text-fg-strong truncate">
                    {bm.title}
                  </h3>
                  <span className="inline-block text-[10px] px-1.5 py-0.2 rounded bg-surface-2 text-fg-muted mt-1 truncate">
                    {bm.category || "常用"}
                  </span>
                </div>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteBookmark(bm.id);
                }}
                title="删除书签"
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-red-500/20 text-fg-subtle hover:text-red-400 active:scale-90 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
              <span className="num-tabular text-[10px] text-fg-subtle font-mono flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-500/60" />
                {bm.clicks || 0} 次使用
              </span>

              <div className="flex items-center gap-3">
                {onOpenDetail && (
                  <button
                    onClick={() => onOpenDetail({ kind: "bookmark", item: bm })}
                    title="查看详情"
                    className="inline-flex items-center gap-1 text-[11px] text-fg-subtle hover:text-fg active:scale-95 transition-all"
                  >
                    <PanelRight className="w-3 h-3" />
                    <span>详情</span>
                  </button>
                )}
                <button
                  onClick={() => onOpenBookmark(bm)}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 active:scale-95 transition-all font-medium"
                >
                  <span>直达</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add Bookmark Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddModalOpen(false)}
            className="fixed inset-0 bg-overlay backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md glass-panel p-6 rounded-3xl border border-line shadow-2xl z-10"
          >
            <h3 className="text-base font-semibold text-fg-strong mb-4">
              添加快捷导航书签
            </h3>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  书签名称
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：Linear / Raycast"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  网址 (URL)
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://……"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  分类标签
                </label>
                <input
                  type="text"
                  placeholder="例如：开发 / 社区 / AI / 部署"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full bg-surface-1 border border-line focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-fg-strong outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 active:scale-95 text-xs font-medium text-fg transition-all"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-medium transition-all shadow-lg shadow-blue-600/20"
                >
                  确认保存
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
