import { NextResponse } from "next/server";
import { listMulticaTasks } from "@/lib/multica";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await listMulticaTasks();
  return NextResponse.json({ success: true, data: result });
}
