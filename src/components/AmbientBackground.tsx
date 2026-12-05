"use client";

import React from "react";

export function AmbientBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {/* Background Deep Gradient (theme driven) */}
      <div className="absolute inset-0 ambient-bg" />

      {/* Floating Ambient Glow Orbs */}
      <div className="absolute -top-[20%] -left-[10%] w-[55vw] h-[55vw] rounded-full ambient-orb-blue blur-[140px] animate-ambient-1" />
      <div className="absolute top-[10%] -right-[15%] w-[50vw] h-[50vw] rounded-full ambient-orb-violet blur-[150px] animate-ambient-2" />
      <div className="absolute -bottom-[20%] left-[20%] w-[60vw] h-[50vw] rounded-full ambient-orb-emerald blur-[160px] animate-ambient-3" />

      {/* Subtle Matrix Grid Texture (theme driven) */}
      <div className="absolute inset-0 ambient-grid" />
    </div>
  );
}
