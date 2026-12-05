"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Theme, useTheme } from "@/lib/useTheme";

const options: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "浅色", icon: <Sun className="w-3.5 h-3.5" /> },
  { value: "dark", label: "深色", icon: <Moon className="w-3.5 h-3.5" /> },
  {
    value: "system",
    label: "跟随系统",
    icon: <Monitor className="w-3.5 h-3.5" />,
  },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const active = options.find((option) => option.value === theme) ?? options[2];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        title={`主题：${active.label}`}
        aria-label="切换主题"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="p-1.5 rounded-lg bg-surface-1 hover:bg-surface-3 border border-line-subtle text-fg-muted hover:text-fg-strong active:scale-95 transition-all"
      >
        {active.icon}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="主题模式"
          className="absolute right-0 top-full mt-2 w-36 glass-panel rounded-xl p-1 z-50"
        >
          {options.map((option) => {
            const isActive = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => {
                  setTheme(option.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors ${
                  isActive
                    ? "text-fg-strong bg-surface-2"
                    : "text-fg-muted hover:text-fg-strong hover:bg-surface-1"
                }`}
              >
                <span className="shrink-0">{option.icon}</span>
                <span className="flex-1 text-left">{option.label}</span>
                {isActive && (
                  <Check className="w-3 h-3 text-blue-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
