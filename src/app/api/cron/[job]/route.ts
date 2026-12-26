import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { runDailyJobs, runDueJobs } from "@/jobs/scheduled";
import { drainEmailQueue } from "@/modules/notifications/service";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Vercel zamanlayıcısının çağırdığı işler (vercel.json). CRON_SECRET tanımlı değilse veya uyuşmuyorsa adres yokmuş gibi davranır. */
export async function GET(request: Request, { params }: { params: Promise<{ job: string }> }) {
  const secret = env().CRON_SECRET;
  const { job } = await params;
  const authorized = !!secret && timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest("Bearer " + secret));
  if (!authorized || !["due", "daily"].includes(job)) return new Response("Bulunamadı", { status: 404 });
  const failed = await (job === "due" ? runDueJobs() : runDailyJobs());
  const emails = await drainEmailQueue(180_000);
  return Response.json({ failed, emails }, { status: failed ? 500 : 200, headers: { "Cache-Control": "no-store" } });
}
