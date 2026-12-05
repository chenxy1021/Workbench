import { dbService, apiSuccess, apiError, getErrorMessage } from "@/lib/db";
import { listAutomationsWithHealth } from "@/lib/automations";
import {
  automationCreateSchema,
  automationUpdateSchema,
  parseBody,
  parseIdParam,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return apiSuccess(await listAutomationsWithHealth(dbService.automations.getAll()));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = parseBody(automationCreateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    return apiSuccess(dbService.automations.create(parsed.data));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = parseBody(automationUpdateSchema, await req.json());
    if (!parsed.ok) return apiError(parsed.error);
    const { id, ...rest } = parsed.data;
    return apiSuccess(dbService.automations.update(id, rest));
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = parseIdParam(new URL(req.url).searchParams.get("id"));
    if (id === null) return apiError("缺少或非法的自动化 ID");
    dbService.automations.delete(id);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(getErrorMessage(error), 500);
  }
}
