import path from "node:path";
import { describe, expect, it } from "vitest";
import { isDevPort, isPathInside, matchProject, parseLsofListeners } from "@/lib/ports";
import { Project } from "@/types/workbench";

function project(id: number, name: string, root: string): Project {
  return {
    id,
    name,
    path: root,
    description: "",
    category: "Frontend",
    ide: "Cursor",
    created_at: "",
  };
}

describe("parseLsofListeners", () => {
  it("按 p/c/n 记录解析端口，并过滤系统保留端口与重复地址", () => {
    const stdout = [
      "p101",
      "cnode",
      "n*:3000",
      "n[::1]:3000",
      "p202",
      "cvite",
      "n127.0.0.1:5173",
      "p303",
      "cGoogle",
      "n*:443",
    ].join("\n");

    expect(parseLsofListeners(stdout)).toEqual([
      { pid: 101, process: "node", port: 3000 },
      { pid: 202, process: "vite", port: 5173 },
    ]);
  });

  it("忽略缺少 pid / 非法端口的残片", () => {
    const stdout = ["cnode", "n*:3000", "p9", "nbad", "n*:70000", "p10", "cbun", "n*:8080"].join(
      "\n"
    );

    expect(parseLsofListeners(stdout)).toEqual([{ pid: 10, process: "bun", port: 8080 }]);
  });
});

describe("isDevPort", () => {
  it("只放行常见开发端口，随机高位端口不参与展示", () => {
    expect(isDevPort(3000)).toBe(true);
    expect(isDevPort(5173)).toBe(true);
    expect(isDevPort(8080)).toBe(true);
    expect(isDevPort(49374)).toBe(false);
    // 5000 / 7000 是 macOS AirPlay 常驻端口，仅在命中工程时展示
    expect(isDevPort(5000)).toBe(false);
    expect(isDevPort(7000)).toBe(false);
  });
});

describe("project 匹配", () => {
  it("isPathInside 只认目录边界，不把 /a/bc 误判为 /a/b 的子目录", () => {
    expect(isPathInside("/work/app/src", "/work/app")).toBe(true);
    expect(isPathInside("/work/app", "/work/app")).toBe(true);
    expect(isPathInside("/work/app2", "/work/app")).toBe(false);
    expect(isPathInside("/work", "/work/app")).toBe(false);
  });

  it("命中多个工程时取路径最长的那个", () => {
    const projects = [project(1, "外层", "/work"), project(2, "内层", "/work/app")];

    expect(matchProject("/work/app/packages/web", projects)?.id).toBe(2);
    expect(matchProject("/work/other", projects)?.id).toBe(1);
    expect(matchProject(undefined, projects)).toBeUndefined();
    expect(matchProject("/elsewhere", projects)).toBeUndefined();
  });

  it("比较前统一 resolve 路径", () => {
    const projects = [project(1, "工程", path.resolve("/work/app"))];
    expect(matchProject("/work/app/./src/../src", projects)?.name).toBe("工程");
  });
});
