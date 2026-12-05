import { apiError, apiSuccess, dbService, getErrorMessage } from "@/lib/db";
import { AI_DEFAULTS, resolveAIConfig } from "@/lib/ai";
import { aiConfigSchema, parseBody } from "@/lib/validation";
import { AIConfigView } from "@/types/workbench";

export const dynamic = "force-dynamic";

function viewOf(settings: Record<string, string>): AIConfigView {
  const config = resolveAIConfig(settings);
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    hasKey: Boolean(config.apiKey),
  };
}

/** GET /api/ai/config —— 返回服务商 / 地址 / 模型，密钥只返回是否存在 */
export async function GET() {
  try {
    return apiSuccess(viewOf(dbService.settings.getAll()));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

/** POST /api/ai/config —— 保存配置；apiKey 传空字符串表示清除 */
export async function POST(req: Request) {
  try {
    const parsed = parseBody(aiConfigSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);

    const defaults = AI_DEFAULTS[parsed.data.provider];
    dbService.settings.set("ai-provider", parsed.data.provider);
    dbService.settings.set("ai-base-url", parsed.data.baseUrl || defaults.baseUrl);
    dbService.settings.set("ai-model", parsed.data.model || defaults.model);
    if (parsed.data.apiKey !== undefined) {
      dbService.settings.set("ai-api-key", parsed.data.apiKey);
    }

    return apiSuccess(viewOf(dbService.settings.getAll()));
  } catch (error) {
    return apiError(getErrorMessage(error), 400);
  }
}
