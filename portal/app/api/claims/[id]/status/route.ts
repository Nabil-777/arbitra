import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ detail: "not found" }, { status: 404 });
  const upstream = await apiFetch(`/v1/claims/${id}`);
  const body = await upstream.json().catch(() => ({ detail: "upstream error" }));
  return NextResponse.json(body, { status: upstream.status });
}
