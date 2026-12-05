"use client";

import React from "react";

export function AmbientBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {/* Background Deep Gradient */}
      <div className="absolute inset-0 bg-radial from-[#0d0f1a]/80 via-[#030305] to-[#010103]" />

      {/* Floating Ambient Glow Orbs */}
      <div className="absolute -top-[20%] -left-[10%] w-[55vw] h-[55vw] rounded-full bg-blue-600/[0.07] blur-[140px] animate-ambient-1" />
      <div className="absolute top-[10%] -right-[15%] w-[50vw] h-[50vw] rounded-full bg-purple-600/[0.08] blur-[150px] animate-ambient-2" />
      <div className="absolute -bottom-[20%] left-[20%] w-[60vw] h-[50vw] rounded-full bg-emerald-600/[0.06] blur-[160px] animate-ambient-3" />

      {/* Subtle Matrix Grid Texture */}
      <div 
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.2) 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
        }}
      />
    </div>
  );
}
