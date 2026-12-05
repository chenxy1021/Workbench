import { FeedItem, FeedSource, FeedSourceType } from "@/types/workbench";

const TYPES: FeedSourceType[] = ["rss", "github"];
const MAX_PER_SOURCE = 8;
const MAX_ITEMS = 15;

function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

function tagText(block: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
  return match ? decodeEntities(match[1]) : undefined;
}

function atomLink(block: string): string | undefined {
  const alternate =
    /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(block) ??
    /<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  return alternate ? decodeEntities(alternate[1]) : undefined;
}

/** 极简 RSS 2.0 / Atom 解析：只取标题、链接、时间，足够信息流卡片展示 */
export function parseFeedXml(xml: string, source: string): FeedItem[] {
  const blocks = [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map((match) => match[0]);
  const items: FeedItem[] = [];

  for (const block of blocks.slice(0, MAX_PER_SOURCE)) {
    const title = tagText(block, "title");
    const link =
      tagText(block, "link") ??
      atomLink(block) ??
      tagText(block, "guid") ??
      tagText(block, "id");
    if (!title || !link) continue;
    const publishedAt =
      tagText(block, "pubDate") ??
      tagText(block, "published") ??
      tagText(block, "updated") ??
      tagText(block, "dc:date");
    items.push({
      id: `${source}:${link}`,
      title,
      link,
      source,
      publishedAt,
    });
  }

  return items;
}

/** 解析设置里保存的订阅源 JSON；损坏时回落到空列表 */
export function parseFeedSources(raw: string | null | undefined): FeedSource[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(
      (item): item is FeedSource =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as FeedSource).url === "string" &&
        TYPES.includes((item as FeedSource).type)
    )
    .map((item) => ({
      id: item.id || item.url,
      type: item.type,
      label: item.label || item.url,
      url: item.url,
    }))
    .slice(0, 12);
}

function githubRepoFromUrl(url: string): { owner: string; repo: string } | null {
  const match = /github\.com\/([^/]+)\/([^/#?]+)/i.exec(url);
  return match ? { owner: match[1], repo: match[2].replace(/\.git$/, "") } : null;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function fetchGithub(source: FeedSource, fetchImpl: FetchLike): Promise<FeedItem[]> {
  const repo = githubRepoFromUrl(source.url);
  if (!repo) throw new Error(`无法识别的 GitHub 地址：${source.url}`);

  const res = await fetchImpl(
    `https://api.github.com/repos/${repo.owner}/${repo.repo}/releases?per_page=${MAX_PER_SOURCE}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "workbench-feed",
      },
    }
  );
  if (!res.ok) throw new Error(`GitHub 请求失败（HTTP ${res.status}）`);

  const releases = (await res.json()) as Array<{
    id: number;
    name?: string | null;
    tag_name?: string;
    html_url?: string;
    published_at?: string;
  }>;

  return releases.slice(0, MAX_PER_SOURCE).flatMap((release) => {
    const title = release.name || release.tag_name;
    if (!title || !release.html_url) return [];
    return [
      {
        id: `${source.label}:${release.id}`,
        title: `${title}`,
        link: release.html_url,
        source: source.label,
        publishedAt: release.published_at,
      },
    ];
  });
}

async function fetchRss(source: FeedSource, fetchImpl: FetchLike): Promise<FeedItem[]> {
  const res = await fetchImpl(source.url, {
    headers: { "User-Agent": "workbench-feed", Accept: "application/rss+xml, application/atom+xml, text/xml" },
  });
  if (!res.ok) throw new Error(`RSS 请求失败（HTTP ${res.status}）`);
  return parseFeedXml(await res.text(), source.label);
}

function timeValue(item: FeedItem): number {
  const value = item.publishedAt ? Date.parse(item.publishedAt) : NaN;
  return Number.isFinite(value) ? value : 0;
}

/** 并发抓取全部订阅源，单源失败不影响其余；按时间倒序截断 */
export async function collectFeeds(
  sources: FeedSource[],
  fetchImpl: FetchLike = fetch
): Promise<{ items: FeedItem[]; errors: string[] }> {
  const results = await Promise.allSettled(
    sources.map((source) =>
      source.type === "github" ? fetchGithub(source, fetchImpl) : fetchRss(source, fetchImpl)
    )
  );

  const items: FeedItem[] = [];
  const errors: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") items.push(...result.value);
    else errors.push(`${sources[index].label}：${(result.reason as Error)?.message ?? "抓取失败"}`);
  });

  items.sort((a, b) => timeValue(b) - timeValue(a));
  return { items: items.slice(0, MAX_ITEMS), errors };
}
