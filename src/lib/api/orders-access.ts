import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";

import { hasStaffTask, type AuthUser } from "../auth/session";
import { getDb } from "../db/client";
import { orders, type Order } from "../db/schema";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class InvalidCursorError extends Error {
  constructor() {
    super("Invalid pagination cursor");
    this.name = "InvalidCursorError";
  }
}

export type OrderListResult = {
  items: Order[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type OrderAccessResult =
  | { status: "ok"; order: Order }
  | { status: "not_found" }
  | { status: "forbidden" };

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function encodeOrderCursor(
  order: Pick<Order, "createdAt" | "id">,
): string {
  return Buffer.from(
    JSON.stringify({
      createdAt: new Date(order.createdAt).toISOString(),
      id: order.id,
    }),
    "utf8",
  ).toString("base64url");
}

export function decodeOrderCursor(
  cursor: string,
): { createdAt: string; id: string } | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );

    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    const { createdAt, id } = record;

    if (typeof createdAt !== "string" || typeof id !== "string") {
      return null;
    }

    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime()) || !isUuid(id)) {
      return null;
    }

    return { createdAt: date.toISOString(), id };
  } catch {
    return null;
  }
}

/** Staff with review rights see all orders; other staff see only their assignments. */
export async function listOrdersForUser(
  user: AuthUser,
  limit: number,
  cursor?: string,
): Promise<OrderListResult> {
  const conditions: SQL[] = [];

  if (user.role === "user") {
    conditions.push(eq(orders.userId, user.id));
  } else if (user.role === "staff") {
    if (!(await hasStaffTask(user, "review_orders"))) {
      conditions.push(eq(orders.assignedStaffId, user.id));
    }
  }
  // Owners/admins and staff with review_orders see all orders.

  if (cursor) {
    const decoded = decodeOrderCursor(cursor);
    if (!decoded) {
      throw new InvalidCursorError();
    }

    conditions.push(
      or(
        sql`${orders.createdAt} < ${new Date(decoded.createdAt)}`,
        and(
          sql`${orders.createdAt} = ${new Date(decoded.createdAt)}`,
          sql`${orders.id} < ${decoded.id}`,
        ),
      )!,
    );
  }

  const rows = await getDb()
    .select()
    .from(orders)
    .where(conditions.length === 0 ? undefined : and(...conditions))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, -1) : rows;
  const last = items[items.length - 1];

  return {
    items,
    nextCursor: hasMore && last ? encodeOrderCursor(last) : null,
    hasMore,
  };
}

export async function getOrderAccess(
  user: AuthUser,
  orderId: string,
): Promise<OrderAccessResult> {
  const [order] = await getDb()
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    return { status: "not_found" };
  }

  if (order.userId === user.id) {
    return { status: "ok", order };
  }

  if (user.role === "owner" || user.role === "admin") {
    return { status: "ok", order };
  }

  if (user.role === "staff") {
    if (order.assignedStaffId === user.id) {
      return { status: "ok", order };
    }

    if (await hasStaffTask(user, "review_orders")) {
      return { status: "ok", order };
    }
  }

  return { status: "forbidden" };
}

export async function canCloneOrder(
  user: AuthUser,
  source: Order,
): Promise<boolean> {
  if (source.userId === user.id) {
    return true;
  }

  if (user.role === "owner" || user.role === "admin") {
    return true;
  }

  return (
    user.role === "staff" &&
    source.assignedStaffId === user.id &&
    (await hasStaffTask(user, "launch_campaigns"))
  );
}
