"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ProjectScriptsPayload } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

/**
 * 一次性拉取所有工程的脚本，按 projectId 建索引；
 * 工程卡片只读 Map，不用每个卡片各发一个请求。
 */
export function useProjectScripts() {
  const [payloads, setPayloads] = useState<ProjectScriptsPayload[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDataAdapter().projects.scripts();
      setPayloads(data);
    } catch {
      setPayloads([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // 首次加载放进 async IIFE：setState 只在 await 之后触发
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getDataAdapter().projects.scripts();
        if (!cancelled) setPayloads(data);
      } catch {
        if (!cancelled) setPayloads([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const byProject = useMemo(
    () => new Map(payloads.map((payload) => [payload.projectId, payload.scripts])),
    [payloads]
  );

  return { byProject, loading, refresh };
}
