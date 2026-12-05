"use client";

import { useCallback, useEffect, useState } from "react";
import { FocusDay } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

/** 最近 N 天的专注 / 完成任务聚合，供推进热力图使用 */
export function useFocusStats(days = 84) {
  const [data, setData] = useState<FocusDay[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getDataAdapter().focus.stats(days));
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stats = await getDataAdapter().focus.stats(days);
        if (!cancelled) setData(stats);
      } catch {
        if (!cancelled) setData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [days]);

  return { data, loading, refresh };
}
