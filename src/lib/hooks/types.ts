export type ToastType = "success" | "error" | "info";

export type ShowToast = (text: string, type?: ToastType) => void;

/** 把 catch 到的未知异常收敛成可展示的文案 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}
