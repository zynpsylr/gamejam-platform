"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/states";
import { ThemeProvider } from "@/components/layout/theme-provider";

/** Beklenmeyen hatalarda teknik ayrıntı gösterilmez. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ThemeProvider area="public">
      <main className="mx-auto max-w-xl px-6 py-24">
        <ErrorState
          description="İşlem tamamlanamadı. Sorun devam ederse sistem yöneticisine başvurun."
          action={<Button onClick={reset}>Tekrar dene</Button>}
        />
      </main>
    </ThemeProvider>
  );
}
