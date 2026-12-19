import { NextResponse, type NextRequest } from "next/server";
import { handlers } from "@/auth";

export const POST = handlers.POST;

// The session endpoint is readable by any script on the page: never let tokens out through it.
export async function GET(req: NextRequest) {
  const res = await handlers.GET(req);
  if (!req.nextUrl.pathname.endsWith("/session") || !res.headers.get("content-type")?.includes("json")) return res;
  const body = await res.json();
  if (body && typeof body === "object") delete body.accessToken;
  const out = NextResponse.json(body, { status: res.status });
  res.headers.forEach((value, key) => {
    if (key !== "content-length" && key !== "content-type") out.headers.append(key, value);
  });
  return out;
}
