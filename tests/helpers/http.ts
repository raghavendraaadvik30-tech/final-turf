import { NextRequest } from "next/server";

const BASE_URL = "http://localhost:3000";

// Builds a NextRequest like the one Next.js passes to a route handler.
// `body` can be an object (sent as JSON) or a raw string (to test invalid JSON).
export function makeRequest(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): NextRequest {
  const { method = "GET", body, headers = {} } = options;
  const init: { method: string; headers: Record<string, string>; body?: string } = {
    method,
    headers: { "content-type": "application/json", ...headers },
  };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }
  return new NextRequest(new URL(path, BASE_URL), init);
}

// Route context for dynamic segments like /api/sports/[id]
export function routeContext(id: string | number) {
  return { params: Promise.resolve({ id: String(id) }) };
}

// Reads status + parsed JSON body from a route response
export async function readResponse(res: Response) {
  return { status: res.status, body: await res.json() };
}
