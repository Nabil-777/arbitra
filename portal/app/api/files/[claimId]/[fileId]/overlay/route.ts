import { apiFetch } from "@/lib/api";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_req: Request, { params }: { params: Promise<{ claimId: string; fileId: string }> }) {
  const { claimId, fileId } = await params;
  if (!UUID.test(claimId) || !UUID.test(fileId)) return new Response("Not found", { status: 404 });
  const upstream = await apiFetch(`/v1/claims/${claimId}/files/${fileId}/overlay`);
  if (!upstream.ok || !upstream.body) return new Response("Not found", { status: 404 });
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
