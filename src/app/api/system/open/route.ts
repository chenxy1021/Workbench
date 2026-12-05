import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";

const execAsync = promisify(exec);

export async function POST(req: Request) {
  try {
    const { targetPath, app } = await req.json();

    if (!targetPath) {
      return NextResponse.json({ success: false, error: "缺少目标路径" }, { status: 400 });
    }

    // Check if path exists
    const exists = fs.existsSync(targetPath);
    if (!exists) {
      return NextResponse.json({ success: false, error: `路径不存在：${targetPath}` }, { status: 404 });
    }

    let command = "";
    if (app === "Cursor") {
      command = `open -a "Cursor" "${targetPath}"`;
    } else if (app === "VSCode" || app === "Visual Studio Code") {
      command = `open -a "Visual Studio Code" "${targetPath}"`;
    } else if (app === "Terminal") {
      command = `open -a "Terminal" "${targetPath}"`;
    } else {
      command = `open "${targetPath}"`;
    }

    await execAsync(command);

    return NextResponse.json({ success: true, message: `已使用 ${app || "默认应用"} 打开` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "打开目标失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
