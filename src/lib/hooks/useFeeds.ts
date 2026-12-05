"use client";

import { useCallback, useEffect, useState } from "react";
import { FeedSnapshot, FeedSource } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

/** 信息流小组件：RSS / GitHub Releases 聚合 */
export function useFeeds() {
  const [snapshot, setSnapshot] = useState<FeedSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setSnapshot(await getDataAdapter().feeds.get());
    } catch {
      setSnapshot(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getDataAdapter().feeds.get();
        if (!cancelled) setSnapshot(data);
      } catch {
        if (!cancelled) setSnapshot(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (sources: FeedSource[]) => {
    setLoading(true);
    try {
      const data = await getDataAdapter().feeds.save(sources);
      setSnapshot(data);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  return { snapshot, loading, refresh, save };
}
