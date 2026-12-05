"use client";

import { useCallback, useState } from "react";
import { ToastMessage } from "@/components/Toast";
import { ShowToast, ToastType } from "./types";

export function useToast(): { toasts: ToastMessage[]; showToast: ShowToast } {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback<ShowToast>((text: string, type: ToastType = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  return { toasts, showToast };
}
