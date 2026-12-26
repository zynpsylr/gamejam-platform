import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Mail, Phone } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { AnimatedDino } from "@/components/brand/animated-dino";
import { Container } from "@/components/layout/container";
import { FOOTER_LINKS } from "@/config/navigation";
import { getPublicContact } from "@/modules/events/queries";

/** İletişim bilgisi yalnızca yayındaki etkinliğe girilmiş gerçek değerden gelir; yoksa gösterilmez. */
async function FooterContact() {
  const contact = await getPublicContact();
  if (!contact) return null;
  return (
    <ul className="mt-4 grid gap-2 text-sm">
      {contact.contactEmail ? (
        <li>
          <a href={`mailto:${contact.contactEmail}`} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground">
            <Mail className="size-4" aria-hidden /> {contact.contactEmail}
          </a>
        </li>
      ) : null}
      {contact.contactPhone ? (
        <li>
          <a href={`tel:${contact.contactPhone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground">
            <Phone className="size-4" aria-hidden /> {contact.contactPhone}
          </a>
        </li>
      ) : null}
    </ul>
  );
}

/** Yıl istek anında hesaplanır (Cache Components altında statik kabuğa gömülmez). */
async function CopyrightYear() {
  await connection();
  return <>{new Date().getFullYear()}</>;
}

export function PublicFooter() {
  return (
    <footer className="bg-surface">
      {/* Dekoratif devre yolu: maskot sayfanın sonunda yürür (azaltılmış harekette durur). */}
      <div aria-hidden className="camp-path">
        <div className="footer-walk absolute bottom-4 left-0"><AnimatedDino facing="right" className="w-20" /></div>
      </div>
      <Container className="grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <BrandLogo variant="compact" />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam etkinliklerinin başvurudan sonuçlara kadar yürütüldüğü platform.
          </p>
        </div>
        <nav aria-label="Platform bağlantıları">
          <h2 className="text-sm font-semibold">Platform</h2>
          <ul className="mt-4 grid gap-2 text-sm">
            {FOOTER_LINKS.map((item) =>
              item.enabled ? (
                <li key={item.href}>
                  <Link href={item.href} className="text-muted-foreground hover:text-foreground">
                    {item.label}
                  </Link>
                </li>
              ) : (
                <li key={item.href} className="flex items-center gap-2 text-muted-foreground/70">
                  <span aria-disabled="true">{item.label}</span>
                  <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px]">Yakında</span>
                </li>
              ),
            )}
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-semibold">Kurumlar ve iletişim</h2>
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
            <li>Balıkesir Üniversitesi</li>
            <li>Balıkesir Teknokent (BAUNTEK)</li>
          </ul>
          <Suspense fallback={null}>
            <FooterContact />
          </Suspense>
        </div>
      </Container>
      <div className="border-t border-border/60">
        <Container className="flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            ©{" "}
            <Suspense fallback={null}>
              <CopyrightYear />
            </Suspense>{" "}
            Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam
          </p>
        </Container>
      </div>
    </footer>
  );
}
