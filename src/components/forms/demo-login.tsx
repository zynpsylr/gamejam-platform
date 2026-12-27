"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { DEMO_ACCOUNTS, type DemoRole } from "@/config/demo-accounts";
import { authClient } from "@/lib/auth-client";
import { Alert } from "@/components/ui/alert";
import { safeNextPath } from "@/utils/safe-redirect";

/** Yalnızca DEMO_LOGIN açıkken çizilir; sunucudaki giriş adresi de aynı ayara bağlıdır. */
export function DemoLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Girişten sonra bu sayfa silinmez, gizlenir (cacheComponents). Gizlenirken sıfırlanmazsa geri dönüldüğünde düğmeler kilitli kalır.
  useLayoutEffect(() => () => setPending(null), []);

  async function signIn(role: DemoRole) {
    setPending(role);
    setError(null);
    // Bağlantı koparsa istek hata fırlatır; bu durumda da düğmeler yeniden açılmalıdır.
    const { error: failure } = await authClient.$fetch("/demo/sign-in", { method: "POST", body: { role } }).catch(() => ({ error: { status: 0 } }));
    if (failure) {
      setPending(null);
      setError(failure.status === 429 ? "Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin." : "Demo hesabı açılamadı. Lütfen biraz sonra tekrar deneyin.");
      return;
    }
    router.push(safeNextPath(searchParams.get("next")));
    router.refresh();
  }

  return (
    <details className="group mt-6 border-t-2 border-border pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 font-semibold hover:text-link [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block">Demo hesaplar</span>
          <span className="block text-sm font-normal text-muted-foreground">Siteyi bu bölümden şifresiz deneyebilirsiniz.</span>
        </span>
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">Bir role tıkla. Rol değiştirmek için çıkış yapıp buraya dön.</p>
      {error ? <Alert tone="danger" className="mb-3">{error}</Alert> : null}
      <ul className="grid gap-2">
        {DEMO_ACCOUNTS.map(({ role, label, hint }) => (
          <li key={role}>
            <button
              type="button"
              disabled={pending !== null}
              aria-busy={pending === role}
              onClick={() => signIn(role)}
              className="w-full cursor-pointer border-2 border-border px-3 py-2 text-left hover:border-primary hover:bg-primary/8 disabled:cursor-wait disabled:opacity-60"
            >
              <span className="block text-sm font-semibold">{pending === role ? "Giriliyor…" : label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">Bu hesapları herkes kullanabilir ve içerikleri herkes görür. Gerçek kişisel bilgi veya belge girme.</p>
    </details>
  );
}
