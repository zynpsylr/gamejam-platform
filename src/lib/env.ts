import "server-only";
import { z } from "zod";
import { SITE_NAME } from "@/config/site";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /** Dağıtım ortamı. NODE_ENV'den bağımsızdır: `next build` her zaman NODE_ENV=production kullanır. */
    APP_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL tanımlı değil"),
    APP_URL: z.url(),
    /** Dosya deposu: `local` (STORAGE_DIR), `s3` (S3 uyumlu kova; S3_* zorunlu olur) veya `vercel-blob` (özel Vercel Blob deposu). */
    STORAGE_DRIVER: z.preprocess(emptyToUndefined, z.enum(["local", "s3", "vercel-blob"]).default("local")),
    STORAGE_DIR: z.string().min(1).default("storage"),
    S3_BUCKET: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_REGION: z.preprocess(emptyToUndefined, z.string().default("us-east-1")),
    S3_ENDPOINT: z.preprocess(emptyToUndefined, z.url().optional()),
    S3_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_FORCE_PATH_STYLE: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("false")).transform((value) => value === "true"),
    /** Vercel Blob deposu projeye bağlanınca Vercel tarafından eklenir. */
    BLOB_READ_WRITE_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
    /**
     * Sürekli çalışan e-posta işçisi olmayan ortamlar (Vercel) içindir: tanımlıysa /api/cron adresleri açılır ve
     * kuyruktaki e-postalar her işlemden hemen sonra gönderilir. Boşsa bu işleri `npm run mail:worker` yapar.
     */
    CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(16, "CRON_SECRET en az 16 karakter olmalı").optional()),
    /**
     * Giriş ekranında herkese açık, tek tıkla demo girişi (ödev/teslim sunucusu). Varsayılan KAPALI. Üretimde kapalıyken
     * demo hesapları hiçbir yolla kullanılamaz. Gerçek başvuru alınan sunucuda açılmaz.
     */
    DEMO_LOGIN: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("false")).transform((value) => value === "true"),
    /** Etkinlik bittikten kaç ay sonra başvurulardaki kişisel veriler silinsin? Boşsa otomatik silme KAPALIDIR. */
    DATA_RETENTION_MONTHS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(6, "En az 6 ay olmalı").max(240).optional()),
    /** HTML5 oyunların sunulduğu ayrı origin (ör. https://oyna.example.edu.tr). Boşsa APP_URL kullanılır ve oyun çerçevesi opak origin'le izole edilir. */
    GAMES_ORIGIN: z.preprocess(emptyToUndefined, z.url().optional()),
    /** ClamAV (clamd) adresi. Boşsa virüs taraması KAPALIDIR; tanımlıysa tarayıcıya ulaşılamadığında yükleme reddedilir. */
    CLAMAV_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
    CLAMAV_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(3310)),
    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET en az 32 karakter olmalı"),
    SMTP_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SMTP_USER: z.preprocess(emptyToUndefined, z.string().optional()),
    SMTP_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),
    MAIL_FROM: z.string().min(1).default(`${SITE_NAME} <no-reply@localhost>`),
  })
  .superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER === "s3") {
      for (const key of ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const) {
        if (!value[key]) ctx.addIssue({ code: "custom", path: [key], message: "STORAGE_DRIVER=s3 iken zorunludur" });
      }
    }
    if (value.STORAGE_DRIVER === "vercel-blob" && !value.BLOB_READ_WRITE_TOKEN) {
      ctx.addIssue({ code: "custom", path: ["BLOB_READ_WRITE_TOKEN"], message: "STORAGE_DRIVER=vercel-blob iken zorunludur" });
    }
    if (value.APP_ENV === "production" && !value.SMTP_HOST) {
      ctx.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "Üretimde SMTP_HOST zorunludur" });
    }
    if (value.APP_ENV === "production" && (!value.GAMES_ORIGIN || !value.GAMES_ORIGIN.startsWith("https://") || new URL(value.GAMES_ORIGIN).host === new URL(value.APP_URL).host)) {
      ctx.addIssue({ code: "custom", path: ["GAMES_ORIGIN"], message: "Üretimde GAMES_ORIGIN, APP_URL'den farklı bir https origin olmalıdır" });
    }
    // Örnek dosyadaki yer tutucu veya kısa/tekrarlı gizli anahtarla üretime çıkılmaz.
    if (value.APP_ENV === "production" && (/replace|change-?me|example|secret-at-least/i.test(value.BETTER_AUTH_SECRET) || new Set(value.BETTER_AUTH_SECRET).size < 12)) {
      ctx.addIssue({ code: "custom", path: ["BETTER_AUTH_SECRET"], message: "Üretimde örnek değer olmayan, rastgele bir BETTER_AUTH_SECRET kullanılmalıdır" });
    }
    if (value.APP_ENV === "production" && !value.APP_URL.startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "Üretimde APP_URL https olmalıdır" });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/** Verilen kaynağı doğrular (test edilebilir); hatalıysa sorun listesi döner. */
export function parseEnv(source: Record<string, string | undefined>) {
  return envSchema.safeParse(source);
}

/** Ortam değişkenlerini ilk kullanımda doğrular. Eksik/hatalı değişkende açık bir hata fırlatır. */
export function env(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Geçersiz ortam değişkenleri:\n${details}`);
  }
  cached = parsed.data;
  return cached;
}
