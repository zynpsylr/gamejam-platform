import { NextResponse } from "next/server";
import { runAction } from "@/lib/action";
import { getCurrentActor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { requestDirectUpload } from "@/modules/direct-uploads/service";

/** Büyük dosyalar için doğrudan yükleme izni. CSRF: Origin başlığı APP_URL ile eşleşmelidir. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return NextResponse.json({ ok: false, error: "Geçersiz istek kaynağı." }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  const clientIp = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const result = await runAction(async () => requestDirectUpload(await getCurrentActor(), body, clientIp));
  return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}
