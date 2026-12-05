import { NextResponse } from "next/server";
import os from "os";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memUsagePercent = Math.round((usedMem / totalMem) * 100);

    const cpus = os.cpus();
    const cpuModel = cpus.length > 0 ? cpus[0].model : "Unknown CPU";
    const cpuCores = cpus.length;

    // Calculate approximate CPU load from times
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
      for (const type in cpu.times) {
        total += (cpu.times as Record<string, number>)[type];
      }
      idle += cpu.times.idle;
    }
    const cpuPercent = total > 0 ? Math.round(((total - idle) / total) * 100) : 0;

    const uptime = os.uptime();
    const platform = os.platform();
    const hostname = os.hostname();

    return NextResponse.json({
      success: true,
      data: {
        cpu: {
          model: cpuModel,
          cores: cpuCores,
          usagePercent: Math.min(Math.max(cpuPercent, 2), 98), // realistic bound
        },
        memory: {
          totalGb: (totalMem / 1024 / 1024 / 1024).toFixed(1),
          usedGb: (usedMem / 1024 / 1024 / 1024).toFixed(1),
          freeGb: (freeMem / 1024 / 1024 / 1024).toFixed(1),
          usagePercent: memUsagePercent,
        },
        system: {
          platform,
          hostname,
          uptimeHours: (uptime / 3600).toFixed(1),
        },
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch stats";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
