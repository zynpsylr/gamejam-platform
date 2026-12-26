import { redirect } from "next/navigation";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { verifyLookupSchema } from "@/modules/certificates/schemas";

export const metadata = { title: "Belge doğrulama", description: "Sertifika numarası veya doğrulama koduyla belge doğrulama." };

async function lookup(formData: FormData) {
  "use server";
  const parsed = verifyLookupSchema.safeParse({ code: formData.get("code") });
  redirect(parsed.success ? "/verify/" + encodeURIComponent(parsed.data.code) : "/verify?hata=1");
}

export default function VerifyPage() {
  return (
    <section aria-labelledby="dogrula" className="py-16">
      <Container className="max-w-xl">
        <h1 id="dogrula" className="font-display text-4xl font-semibold">Belge doğrulama</h1>
        <p className="mt-2 text-muted-foreground">Sertifikadaki belge numarasını (ör. BAUN-2026-000123) veya QR kodundaki doğrulama kodunu girin.</p>
        <form action={lookup} className="mt-6 flex gap-3">
          <label htmlFor="code" className="sr-only">Belge numarası veya doğrulama kodu</label>
          <Input id="code" name="code" required maxLength={40} placeholder="BAUN-2026-000123" />
          <Button type="submit">Doğrula</Button>
        </form>
      </Container>
    </section>
  );
}
