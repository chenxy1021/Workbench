import { afterEach, describe, expect, it, vi } from "vitest";
import { DataAdapterError, httpAdapter } from "@/lib/data-adapter";

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>;

function mockFetch(impl: FetchLike) {
  vi.stubGlobal("fetch", vi.fn(impl));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("httpAdapter 错误归一化", () => {
  it("成功响应直接返回 data", async () => {
    mockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [{ id: 1 }] }),
    }));

    await expect(httpAdapter.bookmarks.list()).resolves.toEqual([{ id: 1 }]);
  });

  it("success=false 时抛出带服务端文案的 DataAdapterError", async () => {
    mockFetch(async () => ({
      ok: false,
      status: 400,
      json: async () => ({ success: false, error: "标题不能为空" }),
    }));

    const error = await httpAdapter.tasks.create({ title: "" }).catch((err) => err);

    expect(error).toBeInstanceOf(DataAdapterError);
    expect((error as Error).message).toBe("标题不能为空");
    expect((error as DataAdapterError).status).toBe(400);
  });

  it("响应不是 JSON 时抛出接口异常", async () => {
    mockFetch(async () => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error("not json");
      },
    }));

    await expect(httpAdapter.notes.list()).rejects.toThrow("接口返回异常（HTTP 502）");
  });

  it("缺少 error 字段时回退到 HTTP 文案", async () => {
    mockFetch(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ success: false }),
    }));

    await expect(httpAdapter.prompts.list()).rejects.toThrow("请求失败（HTTP 500）");
  });

  it("bootstrap 聚合五个领域的数据", async () => {
    mockFetch(async (input) => {
      const url = String(input);
      const data = url.includes("bookmarks")
        ? [{ id: 1, title: "GitHub" }]
        : url.includes("tasks")
          ? [{ id: 2, title: "写周报" }]
          : url.includes("notes")
            ? []
            : url.includes("projects")
              ? []
              : [{ id: 3, title: "模板" }];
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    });

    const data = await httpAdapter.bootstrap();

    expect(data.bookmarks).toHaveLength(1);
    expect(data.tasks).toHaveLength(1);
    expect(data.notes).toHaveLength(0);
    expect(data.projects).toHaveLength(0);
    expect(data.prompts).toHaveLength(1);
  });
});
