import { apiFetch } from "@/lib/api";

const UUID = /^[0-9a-f-]{36}$/;
const PASS_HEADERS = ["content-type", "content-disposition", "content-length", "cache-control"];

// Streams a claim attachment through the server: the browser never holds the API token.
export async function GET(_req: Request, { params }: { params: Promise<{ claimId: string; fileId: string }> }) {
  const { claimId, fileId } = await params;
  if (!UUID.test(claimId) || !UUID.test(fileId)) return new Response("Not found", { status: 404 });
  const upstream = await apiFetch(`/v1/claims/${claimId}/files/${fileId}`);
  if (!upstream.ok || !upstream.body) return new Response("Not found", { status: upstream.status === 410 ? 410 : 404 });
  const headers = new Headers({ "X-Content-Type-Options": "nosniff" });
  for (const h of PASS_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: 200, headers });
}
