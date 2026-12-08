import { Alert } from "@/components/ui/alert";

/** Server action sonucunu form altında gösterir. */
export function FormMessage({ result }: { result: { ok: boolean; message?: string; error?: string } | null }) {
  if (!result) return null;
  if (result.ok) return result.message ? <Alert tone="success">{result.message}</Alert> : null;
  return <Alert tone="danger">{result.error}</Alert>;
}
