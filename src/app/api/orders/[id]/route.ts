import { requireUserApi } from "@/lib/auth/session";
import {
  getOrderAccess,
  isUuid,
} from "@/lib/api/orders-access";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    if (!isUuid(id)) {
      return errorResponse("Order not found", 404);
    }

    const result = await getOrderAccess(user, id);
    if (result.status === "not_found") {
      return errorResponse("Order not found", 404);
    }
    if (result.status === "forbidden") {
      return errorResponse("Forbidden", 403);
    }

    return jsonResponse(result.order);
  } catch (error) {
    console.error("GET /api/orders/[id] failed", error);
    return errorResponse("Internal server error", 500);
  }
}