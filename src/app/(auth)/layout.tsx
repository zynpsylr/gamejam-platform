import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeProvider } from "@/components/layout/theme-provider";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <ThemeProvider area="public">
      <main className="grid min-h-dvh place-items-center bg-muted px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-center">
            <BrandLogo variant="compact" />
          </div>
          <div className="border-2 border-secondary bg-surface p-6 shadow-pixel">{children}</div>
        </div>
      </main>
    </ThemeProvider>
  );
}
