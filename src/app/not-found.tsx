import Link from "next/link";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <ThemeProvider area="public">
      <main className="grid min-h-dvh place-items-center px-6">
        <div className="max-w-md text-center">
          <p className="font-display text-7xl font-semibold text-link">404</p>
          <h1 className="mt-3 text-xl font-semibold">Aradığınız sayfa bulunamadı</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sayfa taşınmış, kaldırılmış ya da görüntüleme yetkiniz olmayabilir.</p>
          <Button asChild className="mt-6">
            <Link href="/">Ana sayfaya dön</Link>
          </Button>
        </div>
      </main>
    </ThemeProvider>
  );
}
