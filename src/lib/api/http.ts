import { NextResponse } from "next/server";

export function jsonResponse(body: unknown, status = 200): Response {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function errorResponse(
  error: string,
  status = 400,
  details?: unknown,
): Response {
  return jsonResponse(
    details === undefined ? { error } : { error, details },
    status,
  );
}
