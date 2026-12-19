import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";

/** Proxies multipart claim submission so the browser never touches API tokens. */
export async function POST(req: Request) {
  const incoming = await req.formData();
  const outbound = new FormData();
  const claim = incoming.get("claim");
  if (typeof claim !== "string") {
    return NextResponse.json({ detail: "missing claim JSON" }, { status: 400 });
  }
  outbound.append("claim", claim);
  for (const entry of incoming.getAll("files")) {
    if (entry instanceof File && entry.size > 0) {
      outbound.append("files", entry, entry.name);
    }
  }
  const upstream = await apiFetch("/v1/claims", { method: "POST", body: outbound });
  const body = await upstream.json().catch(() => ({ detail: "upstream error" }));
  return NextResponse.json(body, { status: upstream.status });
}
