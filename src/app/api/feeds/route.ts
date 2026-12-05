import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { collectFeeds, parseFeedSources } from "@/lib/feeds";
import { feedsSaveSchema, parseBody } from "@/lib/validation";
import { FeedSnapshot, FeedSource } from "@/types/workbench";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache: { at: number; sources: string; snapshot: FeedSnapshot } | null = null;

async function buildSnapshot(sources: FeedSource[]): Promise<FeedSnapshot> {
  const { items, errors } = await collectFeeds(sources);
  return {
    sources,
    items,
    fetchedAt: new Date().toISOString(),
    ...(errors.length ? { errors } : {}),
  };
}

/** GET /api/feeds —— 抓取已配置的 RSS / GitHub Releases，10 分钟内复用缓存 */
export async function GET() {
  try {
    const raw = dbService.settings.getAll()["feed-sources"] ?? null;
    const sources = parseFeedSources(raw);

    if (cache && cache.sources === raw && Date.now() - cache.at < CACHE_TTL_MS) {
      return apiSuccess(cache.snapshot);
    }

    const snapshot = await buildSnapshot(sources);
    cache = { at: Date.now(), sources: raw ?? "", snapshot };
    return apiSuccess(snapshot);
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

/** PUT /api/feeds —— { sources } 覆盖保存订阅源 */
export async function PUT(req: Request) {
  try {
    const parsed = parseBody(feedsSaveSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const sources = parsed.data.sources.map((source) => ({
      ...source,
      id: source.id || source.url,
    }));
    dbService.settings.set("feed-sources", JSON.stringify(sources));
    cache = null;

    return apiSuccess(await buildSnapshot(sources));
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
