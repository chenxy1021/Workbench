"use client";

import { useCallback, useEffect, useState } from "react";
import { AgentCliStatus } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

/** 本地 Agent CLI 状态：进入仪表盘时扫一次，支持手动重新检测 */
export function useAgentClis() {
  const [agents, setAgents] = useState<AgentCliStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDataAdapter().system.agents();
      setAgents(data);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "检测失败");
    } finally {
      setLoading(false);
    }
  }, []);

  // 首次加载放进 async IIFE：setState 只在 await 之后触发，避免 effect 内同步更新
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getDataAdapter().system.agents();
        if (!cancelled) {
          setAgents(data);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "检测失败");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { agents, loading, error, refresh };
}
