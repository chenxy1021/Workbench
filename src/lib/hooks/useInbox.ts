"use client";

import { useCallback, useEffect, useState } from "react";
import { InboxItem, InboxTarget } from "@/types/workbench";
import { getDataAdapter } from "@/lib/data-adapter";

export function useInbox() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await getDataAdapter().inbox.list());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getDataAdapter().inbox.list();
        if (!cancelled) setItems(list);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const create = useCallback(async (content: string) => {
    const item = await getDataAdapter().inbox.create(content);
    setItems((prev) => [item, ...prev]);
    return item;
  }, []);

  const remove = useCallback(async (id: number) => {
    await getDataAdapter().inbox.remove(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const convert = useCallback(async (id: number, target: InboxTarget) => {
    const result = await getDataAdapter().inbox.convert(id, target);
    setItems((prev) => prev.filter((item) => item.id !== id));
    return result;
  }, []);

  return { items, loading, refresh, create, remove, convert };
}
