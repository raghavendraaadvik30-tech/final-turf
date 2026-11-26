import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { bulkPriceRuleSchema } from "@/server/modules/price-rules/price-rule.schema";
import { priceRuleService } from "@/server/modules/price-rules/price-rule.service";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();
    const body = bulkPriceRuleSchema.parse(await req.json());
    const result = await priceRuleService.bulkUpsert(body, userId);
    return ok("Price rules updated successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}
