import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SponsorLogos } from "@/components/home/sponsor-logos";

/**
 * Sponsor alanı: öne çıkan etkinliğin yönetim panelinden girilen, herkese açık sponsorları.
 * Sponsor yoksa sahte kart gösterilmez; iletişim e-postası varsa destek olmak isteyenlere bağlantı verilir.
 */
export function SponsorsBand({ contactEmail, sponsors = [] }: { contactEmail: string | null; sponsors?: Parameters<typeof SponsorLogos>[0]["sponsors"] }) {
  return (
    <div className="grid gap-6">
    {sponsors.length ? <><h2 id="sponsorlar" className="font-display text-2xl font-semibold sm:text-3xl">Sponsorlar ve destekçiler</h2><SponsorLogos sponsors={sponsors} /></> : null}
    <div className="grid items-center gap-6 section-tint tone-orange border-2 border-dashed border-tone px-6 py-8 md:grid-cols-[1fr_auto] md:px-10">
      <div>
        {sponsors.length ? (
          <p className="max-w-2xl text-muted-foreground">Kampa ve Game Jam&apos;e destek olmak isteyen kurumlar organizasyon ekibine yazabilir.</p>
        ) : (
          <>
            <h2 id="sponsorlar" className="font-display text-2xl font-semibold sm:text-3xl">Sponsorlar ve destekçiler</h2>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Bu dönemin sponsor ve destekçileri açıklandığında logolarıyla burada yer alacak. Kampa ve Game Jam&apos;e destek olmak isteyen
              kurumlar organizasyon ekibine yazabilir.
            </p>
          </>
        )}
      </div>
      {contactEmail ? (
        <Button asChild variant="pixel" size="lg">
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent("Sponsorluk")}`}>
            <Mail aria-hidden /> Destek ol
          </a>
        </Button>
      ) : null}
    </div>
    </div>
  );
}
