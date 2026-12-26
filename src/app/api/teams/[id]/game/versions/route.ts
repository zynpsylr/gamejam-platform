import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { env } from "@/lib/env";
import { UnauthorizedError, ValidationError } from "@/lib/errors";
import { GAME_LIMITS } from "@/modules/games/build";
import { uploadGameVersion } from "@/modules/games/service";
import { receiveUploads } from "@/modules/direct-uploads/service";

/**
 * HTML5 derleme yükleme. Server action gövde sınırı (11 MB) büyük derlemelere yetmediği için ayrı rota.
 * CSRF: oturum çerezi SameSite=Lax; ayrıca Origin başlığı APP_URL ile eşleşmelidir. Boyut, gövde okunmadan önce denetlenir.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return NextResponse.json({ ok: false, error: "Geçersiz istek kaynağı." }, { status: 403 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!length || length > GAME_LIMITS.archiveBytes + 64 * 1024) return NextResponse.json({ ok: false, error: "Arşiv en fazla 80 MB olabilir." }, { status: 413 });
  const result = await runAction(async () => {
    const actor = await requireActor();
    const teamId = z.uuid().parse((await params).id);
    const form = await receiveUploads(await request.formData(), "game");
    const file = form.get("archive");
    if (!(file instanceof File) || file.size === 0) throw new ValidationError("Bir .zip derleme dosyası seçin.", { archive: ["Bir .zip derleme dosyası seçin."] });
    const version = await uploadGameVersion(actor, teamId, file, { notes: form.get("notes") ?? "" });
    revalidatePath("/team/" + teamId + "/game");
    return { number: version.number };
  }, "Sürüm yüklendi.");
  const status = result.ok ? 200 : result.error === new UnauthorizedError().message ? 401 : 400;
  return NextResponse.json(result, { status });
}
