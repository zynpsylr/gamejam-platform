import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckInButton } from "@/components/forms/training-forms";
import { Container } from "@/components/layout/container";
import { LoadingState } from "@/components/shared/states";
import { getCurrentActor } from "@/lib/authorization";
import { checkInTokenSchema } from "@/modules/attendance/schemas";

export const metadata = { title: "Yoklama", robots: { index: false, follow: false } };

/** QR kodun açtığı sayfa. Yoklama otomatik alınmaz: giriş yapmış katılımcı butona basarak onaylar. */
export default function AttendPage({ searchParams }: PageProps<"/attend">) {
  return <Suspense fallback={<LoadingState />}><AttendContent searchParams={searchParams} /></Suspense>;
}

async function AttendContent({ searchParams }: Pick<PageProps<"/attend">, "searchParams">) {
  await connection();
  const search = await searchParams;
  const token = typeof search.t === "string" ? search.t : "";
  const valid = checkInTokenSchema.safeParse(token).success;
  const actor = await getCurrentActor();
  if (!actor && valid) redirect("/login?next=" + encodeURIComponent("/attend?t=" + token));
  return (
    <Container className="py-16">
      <div className="mx-auto grid max-w-md gap-4 border bg-card p-6">
        <h1 className="font-display text-2xl">Eğitim yoklaması</h1>
        {valid && actor ? (
          <>
            <p className="text-sm text-muted-foreground">{actor.name} olarak yoklamaya katılıyorsun. Kodun süresi dolmadan butona bas.</p>
            <CheckInButton token={token} />
          </>
        ) : <p className="text-sm">Yoklama bağlantısı geçersiz. QR kodu yeniden okut veya eğitmenden yeni kod iste.</p>}
      </div>
    </Container>
  );
}
