import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/layout/public-header";
import { ThemeProvider } from "@/components/layout/theme-provider";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <ThemeProvider area="public">
      <div className="public-site flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
          İçeriğe geç
        </a>
        <PublicHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <PublicFooter />
      </div>
    </ThemeProvider>
  );
}
