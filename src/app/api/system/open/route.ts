import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import { expandHomePath } from "@/lib/git";
import { parseBody, systemOpenSchema } from "@/lib/validation";

const execFileAsync = promisify(execFile);

/**
 * 应用白名单：前端只传标识，服务端映射到固定的 .app 名称。
 * 参数始终以数组交给 execFile，路径里的空格、引号、$() 等都不会被 shell 解释。
 */
const APP_TARGETS: Record<string, string> = {
  Cursor: "Cursor",
  VSCode: "Visual Studio Code",
  "Visual Studio Code": "Visual Studio Code",
  Terminal: "Terminal",
};

export async function POST(req: Request) {
  try {
    const parsed = parseBody(systemOpenSchema, await req.json());
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }

    // 端口雷达会传 http://localhost:xxxx，这类目标直接交给 open，不做文件系统校验
    const rawTarget = parsed.data.targetPath;
    if (/^https?:\/\//i.test(rawTarget)) {
      let url: URL;
      try {
        url = new URL(rawTarget);
      } catch {
        return NextResponse.json({ success: false, error: "非法的 URL" }, { status: 400 });
      }
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return NextResponse.json({ success: false, error: "非法的 URL" }, { status: 400 });
      }
      await execFileAsync("open", [url.toString()], { timeout: 10000, windowsHide: true });
      return NextResponse.json({ success: true, message: "已在浏览器打开" });
    }

    const targetPath = expandHomePath(rawTarget);
    if (!fs.existsSync(targetPath)) {
      return NextResponse.json(
        { success: false, error: `路径不存在：${targetPath}` },
        { status: 404 }
      );
    }

    const appName = parsed.data.app ? APP_TARGETS[parsed.data.app] : undefined;
    const args = appName ? ["-a", appName, targetPath] : [targetPath];
    await execFileAsync("open", args, { timeout: 10000, windowsHide: true });

    return NextResponse.json({
      success: true,
      message: `已使用 ${appName || parsed.data.app || "默认应用"} 打开`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "打开目标失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
