import { describe, expect, it, vi } from "vitest";
import { collectFeeds, parseFeedSources, parseFeedXml } from "@/lib/feeds";
import { FeedSource } from "@/types/workbench";

const RSS = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <title>博客</title>
    <item>
      <title>第一篇 &amp; 文章</title>
      <link>https://example.com/1</link>
      <pubDate>Mon, 01 Dec 2025 08:00:00 GMT</pubDate>
    </item>
    <item>
      <title><![CDATA[第二篇 <代码>]]></title>
      <link>https://example.com/2</link>
      <pubDate>Tue, 02 Dec 2025 08:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>Release 1.0</title>
    <link rel="alternate" href="https://example.com/releases/1.0"/>
    <updated>2025-12-03T10:00:00Z</updated>
  </entry>
</feed>`;

describe("parseFeedXml", () => {
  it("解析 RSS 2.0：标题实体解码、链接与时间", () => {
    const items = parseFeedXml(RSS, "博客");

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "博客:https://example.com/1",
      title: "第一篇 & 文章",
      link: "https://example.com/1",
      source: "博客",
      publishedAt: "Mon, 01 Dec 2025 08:00:00 GMT",
    });
    expect(items[1].title).toBe("第二篇");
  });

  it("解析 Atom：读取 href 链接与 updated 时间", () => {
    const [item] = parseFeedXml(ATOM, "GitHub");

    expect(item.title).toBe("Release 1.0");
    expect(item.link).toBe("https://example.com/releases/1.0");
    expect(item.publishedAt).toBe("2025-12-03T10:00:00Z");
  });

  it("缺少标题或链接的条目被忽略", () => {
    expect(parseFeedXml("<rss><item><title>无链接</title></item></rss>", "x")).toEqual([]);
    expect(parseFeedXml("不是 XML", "x")).toEqual([]);
  });

  it("丢弃 javascript: / data: 等非 http(s) 链接，防止前端 XSS", () => {
    const xml = `<rss><channel>
      <item><title>恶意</title><link>javascript:alert(document.cookie)</link></item>
      <item><title>内联数据</title><link>data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;</link></item>
      <item><title>正常</title><link>https://example.com/ok</link></item>
    </channel></rss>`;

    expect(parseFeedXml(xml, "源").map((item) => item.link)).toEqual(["https://example.com/ok"]);
  });
});

describe("parseFeedSources", () => {
  it("过滤非法条目并补全 id / label", () => {
    const sources = parseFeedSources(
      JSON.stringify([
        { type: "rss", url: "https://example.com/feed.xml" },
        { type: "github", url: "https://github.com/vercel/next.js", label: "Next.js" },
        { type: "unknown", url: "https://bad.example.com" },
        { type: "rss" },
        null,
      ])
    );

    expect(sources).toEqual([
      { id: "https://example.com/feed.xml", type: "rss", label: "https://example.com/feed.xml", url: "https://example.com/feed.xml" },
      { id: "https://github.com/vercel/next.js", type: "github", label: "Next.js", url: "https://github.com/vercel/next.js" },
    ]);
  });

  it("空值与损坏 JSON 回落到空列表", () => {
    expect(parseFeedSources(null)).toEqual([]);
    expect(parseFeedSources("not json")).toEqual([]);
    expect(parseFeedSources('{"type":"rss"}')).toEqual([]);
  });

  it("拒绝非 http(s) 的订阅源地址", () => {
    const sources = parseFeedSources(
      JSON.stringify([
        { type: "rss", url: "file:///etc/passwd" },
        { type: "rss", url: "javascript:alert(1)" },
        { type: "rss", url: "https://example.com/ok.xml" },
      ])
    );

    expect(sources.map((item) => item.url)).toEqual(["https://example.com/ok.xml"]);
  });
});

describe("collectFeeds", () => {
  const sources: FeedSource[] = [
    { id: "rss", type: "rss", label: "博客", url: "https://example.com/feed.xml" },
    { id: "gh", type: "github", label: "next.js", url: "https://github.com/vercel/next.js" },
    { id: "bad", type: "rss", label: "坏源", url: "https://example.com/broken.xml" },
  ];

  it("并发抓取、按时间倒序，单源失败只记录错误", async () => {
    const fetchImpl = vi.fn(async (input: string) => {
      if (input.includes("api.github.com")) {
        return new Response(
          JSON.stringify([
            {
              id: 9,
              name: "v16.0.0",
              html_url: "https://github.com/vercel/next.js/releases/tag/v16.0.0",
              published_at: "2025-12-04T09:00:00Z",
            },
          ]),
          { status: 200 }
        );
      }
      if (input.includes("broken")) return new Response("nope", { status: 500 });
      return new Response(RSS, { status: 200 });
    });

    const { items, errors } = await collectFeeds(sources, fetchImpl as unknown as typeof fetch);

    expect(items.map((item) => item.title)).toEqual(["v16.0.0", "第二篇", "第一篇 & 文章"]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("坏源");
    expect(errors[0]).toContain("500");

    // 每个外部请求都应带上超时信号（mock 只声明了一个入参，这里按实际调用断言）
    const calls = fetchImpl.mock.calls as unknown as Array<[string, RequestInit]>;
    for (const call of calls) {
      expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("拒绝 file:// 等非 http(s) 订阅源，且不发起请求", async () => {
    const fetchImpl = vi.fn();
    const { items, errors } = await collectFeeds(
      [{ id: "evil", type: "rss", label: "evil", url: "file:///etc/passwd" }],
      fetchImpl as unknown as typeof fetch
    );

    expect(items).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(errors[0]).toContain("仅支持 http/https");
  });

  it("无法识别的 GitHub 地址作为单源错误", async () => {
    const { items, errors } = await collectFeeds(
      [{ id: "x", type: "github", label: "x", url: "https://gitlab.com/a/b" }],
      vi.fn() as unknown as typeof fetch
    );

    expect(items).toEqual([]);
    expect(errors[0]).toContain("无法识别的 GitHub 地址");
  });
});
