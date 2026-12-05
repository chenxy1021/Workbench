import { describe, expect, it } from "vitest";
import { evaluateAutomationHealth } from "@/lib/automations";
import { buildContentCalendar, classifyContent } from "@/lib/content-calendar";
import { extractWorkdir } from "@/lib/multica";
import { effectiveResourceStatus, getExpiringResources } from "@/lib/resources";
import { looksLikeSecret, resourceCreateSchema } from "@/lib/validation";
import { Automation, Resource, Task } from "@/types/workbench";

const now = new Date("2026-12-06T12:00:00+08:00");

function automation(overrides: Partial<Automation> = {}): Automation {
  return {
    id: 1,
    name: "头条微头条",
    description: "",
    cadence_minutes: 60,
    probe: "heartbeat_file",
    target: "toutiao",
    on_demand: 0,
    enabled: 1,
    last_run_at: null,
    last_output: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

function resource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: 1,
    name: "示例服务器",
    type: "server",
    purpose: "",
    status: "online",
    credential_location: "1Password > infra",
    expires_at: null,
    open_url: null,
    project_id: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

describe("evaluateAutomationHealth", () => {
  const at = (minutesAgo: number) =>
    new Date(now.getTime() - minutesAgo * 60000).toISOString();

  it("暂停优先于按需与节律判定", () => {
    expect(
      evaluateAutomationHealth(
        automation({ enabled: 0, on_demand: 1, last_run_at: at(9999) }),
        now
      )
    ).toBe("paused");
  });

  it("按需任务不参与节律考核", () => {
    expect(
      evaluateAutomationHealth(automation({ on_demand: 1, last_run_at: at(9999) }), now)
    ).toBe("on_demand");
  });

  it("从未观测为灰灯，观测时间优先于最近运行", () => {
    expect(evaluateAutomationHealth(automation(), now)).toBe("gray");
    expect(
      evaluateAutomationHealth(
        automation({ last_run_at: at(9999), observed_at: at(30) }),
        now
      )
    ).toBe("green");
  });

  it("1.5x 内绿灯，1.5x–3x 黄灯，超过 3x 红灯", () => {
    expect(evaluateAutomationHealth(automation({ last_run_at: at(90) }), now)).toBe("green");
    expect(evaluateAutomationHealth(automation({ last_run_at: at(91) }), now)).toBe("yellow");
    expect(evaluateAutomationHealth(automation({ last_run_at: at(180) }), now)).toBe("yellow");
    expect(evaluateAutomationHealth(automation({ last_run_at: at(181) }), now)).toBe("red");
  });
});

describe("getExpiringResources", () => {
  it("只收已过期与 7 天内到期的资源，并按到期日排序", () => {
    const items = [
      resource({ id: 1, expires_at: "2026-12-01" }),
      resource({ id: 2, expires_at: null }),
      resource({ id: 3, expires_at: "2026-12-20" }),
      resource({ id: 4, expires_at: "2026-12-10" }),
      resource({ id: 5, expires_at: "2026-12-13" }),
    ];

    expect(getExpiringResources(items, 7, now).map((item) => item.id)).toEqual([1, 4, 5]);
  });
});

describe("effectiveResourceStatus", () => {
  it("到期日已过则强制显示已过期", () => {
    const expired = resource({ status: "online", expires_at: "2026-12-05" });
    expect(effectiveResourceStatus(expired, now)).toBe("expired");
    expect(effectiveResourceStatus(resource({ status: "offline" }), now)).toBe("offline");
  });
});

describe("内容日历与 Multica 任务", () => {
  it("按关键词归类，视频优先于头条", () => {
    expect(classifyContent({ title: "头条视频成片", tags: "" })).toBe("video");
    expect(classifyContent({ title: "Threads 日常", tags: "内容" })).toBe("threads");
    expect(classifyContent({ title: "发一条微头条", tags: "" })).toBe("toutiao");
    expect(classifyContent({ title: "普通开发任务", tags: "" })).toBe(null);
  });

  it("按自然日聚合，只收当月有日期的内容任务", () => {
    const tasks = [
      {
        id: 1,
        title: "头条：周报",
        tags: "",
        status: "todo" as const,
        pinned_date: "2026-12-06",
        due_date: null,
        completed_at: null,
      },
      {
        id: 2,
        title: "Threads 串文",
        tags: "",
        status: "todo" as const,
        pinned_date: null,
        due_date: "2026-12-20",
        completed_at: null,
      },
      {
        id: 3,
        title: "剪辑成片",
        tags: "",
        status: "done" as const,
        pinned_date: null,
        due_date: null,
        completed_at: "2026-12-01 10:00:00",
      },
      {
        id: 4,
        title: "头条：下月",
        tags: "",
        status: "todo" as const,
        pinned_date: "2027-01-02",
        due_date: null,
        completed_at: null,
      },
    ] as unknown as Task[];

    const calendar = buildContentCalendar(tasks, "2026-12");
    expect(Object.keys(calendar).sort()).toEqual(["2026-12-01", "2026-12-06", "2026-12-20"]);
    expect(calendar["2026-12-01"][0].channel).toBe("video");
  });

  it("从描述 / metadata 中提取工作目录", () => {
    expect(
      extractWorkdir({ description: "工作目录：`/Users/me/project`" })
    ).toBe("/Users/me/project");
    expect(extractWorkdir({ metadata: { workdir: "~/work" } })).toBe("~/work");
    expect(extractWorkdir({ description: "没有目录" })).toBe(null);
  });
});

describe("零密钥规则", () => {
  it("识别常见密钥形态", () => {
    for (const text of [
      "sk-1234567890abcdef",
      "ghp_1234567890abcdefghij",
      "github_pat_11ABCDEFGHIJKLMNOPQRST",
      "AIzaSyA1234567890abcdefgh",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0",
      "xoxb-1234567890",
      "AKIAIOSFODNN7EXAMPLE",
      "-----BEGIN PRIVATE KEY-----",
    ]) {
      expect(looksLikeSecret(text), text).toBe(true);
    }
  });

  it("普通凭证位置通过，密钥形态被拒绝", () => {
    expect(
      resourceCreateSchema.safeParse({
        name: "OpenAI",
        credential_location: "1Password > ai",
      }).success
    ).toBe(true);

    expect(
      resourceCreateSchema.safeParse({
        name: "OpenAI",
        credential_location: "sk-1234567890abcdef",
      }).success
    ).toBe(false);
  });
});
