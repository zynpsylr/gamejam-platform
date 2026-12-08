import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Sponsor alanı. Sponsor modülü (Aşama 6) gelene kadar logo veya sahte kart gösterilmez.
 * Etkinliğe gerçek bir iletişim e-postası girilmişse destek olmak isteyenler için bağlantı verilir.
 */
export function SponsorsBand({ contactEmail }: { contactEmail: string | null }) {
  return (
    <div className="grid items-center gap-6 border-2 border-dashed border-secondary px-6 py-8 md:grid-cols-[1fr_auto] md:px-10">
      <div>
        <h2 id="sponsorlar" className="font-display text-2xl font-semibold sm:text-3xl">
          Sponsorlar ve destekçiler
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Bu dönemin sponsor ve destekçileri açıklandığında logolarıyla burada yer alacak. Kampa ve Game Jam&apos;e destek olmak isteyen
          kurumlar organizasyon ekibine yazabilir.
        </p>
      </div>
      {contactEmail ? (
        <Button asChild variant="pixel" size="lg">
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent("Sponsorluk")}`}>
            <Mail aria-hidden /> Destek ol
          </a>
        </Button>
      ) : null}
    </div>
  );
}
