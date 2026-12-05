import { NextResponse } from "next/server";
import { apiError, apiSuccess, getErrorMessage } from "@/lib/db";
import { collectExportData, toMarkdown } from "@/lib/backup";
import { ExportPayload } from "@/types/workbench";

export const dynamic = "force-dynamic";

/** GET /api/data/export?format=json|markdown —— 全量导出 */
export async function GET(req: Request) {
  try {
    const format = new URL(req.url).searchParams.get("format") || "json";
    const data = collectExportData();
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === "markdown") {
      return new NextResponse(toMarkdown(data), {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="workbench-${stamp}.md"`,
        },
      });
    }

    const payload: ExportPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    };
    return apiSuccess(payload);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
