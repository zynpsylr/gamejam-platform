import "server-only";
import { lstat, mkdir, readdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { S3Client } from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

export type StoredObject = { key: string; modifiedAt: Date };

/** Dosya deposu. Anahtarlar `/` ile ayrılmış göreli yollardır; anlamlarını ve doğrulamasını `lib/storage.ts` bilir. */
export interface StorageBackend {
  put(key: string, data: Uint8Array): Promise<void>;
  /** Dosya yoksa null. Diğer hatalar (ağ, yetki) fırlatılır. */
  get(key: string): Promise<Buffer | null>;
  /** Dosya zaten yoksa sessizce geçer. */
  remove(key: string): Promise<void>;
  removePrefix(prefix: string): Promise<void>;
  list(prefix?: string): Promise<StoredObject[]>;
  /** Tarayıcının dosyayı uygulamadan geçirmeden bu anahtara yazabileceği kısa ömürlü izin. Desteklenmiyorsa tanımsızdır. */
  createUploadToken?(key: string, maxBytes: number): Promise<string>;
  /** Bir oyun derlemesindeki en fazla dosya sayısı (yazma başına ücret/kota uygulayan depolarda). */
  maxGameFiles?: number;
}

const missing = (error: unknown) => ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException)?.code ?? "");

export function createLocalBackend(directory: string): StorageBackend {
  const root = path.resolve(directory);
  const resolve = (key: string) => {
    const target = path.resolve(root, key);
    if (!target.startsWith(root + path.sep)) throw new Error("Geçersiz depolama anahtarı.");
    return target;
  };
  return {
    async put(key, data) {
      const target = resolve(key);
      await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
      await writeFile(target, data, { flag: "wx", mode: 0o600 });
    },
    async get(key) {
      const target = resolve(key);
      try {
        // Sembolik bağlantı izlenmez: depo dışındaki bir dosya okunamaz.
        return (await lstat(target)).isFile() ? await readFile(target) : null;
      } catch (error) {
        if (missing(error)) return null;
        throw error;
      }
    },
    async remove(key) {
      await unlink(resolve(key)).catch((error) => { if (!missing(error)) throw error; });
    },
    async removePrefix(prefix) {
      await rm(resolve(prefix), { recursive: true, force: true });
    },
    async list(prefix = "") {
      const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch((error) => { if (missing(error)) return []; throw error; });
      const objects = await Promise.all(entries.filter((e) => e.isFile()).map(async (e) => {
        const full = path.join(e.parentPath, e.name);
        return { key: path.relative(root, full).split(path.sep).join("/"), modifiedAt: (await lstat(full)).mtime };
      }));
      return objects.filter((o) => o.key.startsWith(prefix));
    },
  };
}

export type S3Settings = { bucket: string; region: string; endpoint?: string; accessKeyId: string; secretAccessKey: string; forcePathStyle: boolean };

/** S3 uyumlu depo (AWS S3, MinIO, Cloudflare R2…). Kova özel olmalı; dosyalar yalnızca uygulamanın yetki kontrollü rotalarından sunulur. */
export function createS3Backend(settings: S3Settings): StorageBackend {
  let client: S3Client | undefined;
  const Bucket = settings.bucket;
  // SDK yalnızca S3 seçiliyse yüklenir.
  const s3 = async () => {
    const sdk = await import("@aws-sdk/client-s3");
    client ??= new sdk.S3Client({
      region: settings.region,
      endpoint: settings.endpoint,
      forcePathStyle: settings.forcePathStyle,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
      // Yeni SDK'nın varsayılan ek sağlama toplamlarını her S3 uyumlu sunucu desteklemez.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    return { sdk, client };
  };
  async function list(Prefix?: string) {
    const { sdk, client } = await s3();
    const objects: StoredObject[] = [];
    let ContinuationToken: string | undefined;
    do {
      const page = await client.send(new sdk.ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }));
      for (const o of page.Contents ?? []) if (o.Key && o.LastModified) objects.push({ key: o.Key, modifiedAt: o.LastModified });
      ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (ContinuationToken);
    return objects;
  }
  async function remove(Key: string) {
    const { sdk, client } = await s3();
    await client.send(new sdk.DeleteObjectCommand({ Bucket, Key }));
  }
  return {
    async put(Key, Body) {
      const { sdk, client } = await s3();
      await client.send(new sdk.PutObjectCommand({ Bucket, Key, Body, ContentType: "application/octet-stream" }));
    },
    async get(Key) {
      const { sdk, client } = await s3();
      try {
        const object = await client.send(new sdk.GetObjectCommand({ Bucket, Key }));
        return object.Body ? Buffer.from(await object.Body.transformToByteArray()) : null;
      } catch (error) {
        if (error instanceof sdk.NoSuchKey) return null;
        throw error;
      }
    },
    remove,
    async removePrefix(prefix) {
      for (const object of await list(prefix.replace(/\/?$/, "/"))) await remove(object.key);
    },
    list,
  };
}

/**
 * Vercel Blob (özel depo). Dosyalar yalnızca uygulamanın yetki kontrollü rotalarından sunulur.
 * Vercel tek istekte en fazla 4,5 MB kabul ettiği için büyük dosyalar `createUploadToken` ile tarayıcıdan doğrudan yüklenir.
 */
export function createVercelBlobBackend(token: string): StorageBackend {
  const sdk = () => import("@vercel/blob");
  async function list(prefix?: string) {
    const blob = await sdk();
    const objects: StoredObject[] = [];
    let cursor: string | undefined;
    do {
      const page = await blob.list({ token, prefix, cursor });
      for (const b of page.blobs) objects.push({ key: b.pathname, modifiedAt: b.uploadedAt });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return objects;
  }
  return {
    // Ücretsiz planda ayda 2.000 yazma hakkı vardır; aşılırsa depo 30 gün kapanır.
    maxGameFiles: 300,
    async put(key, data) {
      await (await sdk()).put(key, Buffer.from(data), { access: "private", token, addRandomSuffix: false, contentType: "application/octet-stream" });
    },
    async get(key) {
      const result = await (await sdk()).get(key, { access: "private", token });
      return result?.statusCode === 200 ? Buffer.from(await new Response(result.stream).arrayBuffer()) : null;
    },
    async remove(key) {
      await (await sdk()).del(key, { token });
    },
    async removePrefix(prefix) {
      const keys = (await list(prefix.replace(/\/?$/, "/"))).map((o) => o.key);
      if (keys.length) await (await sdk()).del(keys, { token });
    },
    list,
    async createUploadToken(pathname, maximumSizeInBytes) {
      const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
      return generateClientTokenFromReadWriteToken({ token, pathname, maximumSizeInBytes, addRandomSuffix: false, validUntil: Date.now() + 15 * 60_000 });
    },
  };
}

let cached: StorageBackend | undefined;
export function storage(): StorageBackend {
  if (cached) return cached;
  const e = env();
  cached = e.STORAGE_DRIVER === "vercel-blob"
    ? createVercelBlobBackend(e.BLOB_READ_WRITE_TOKEN!)
    : e.STORAGE_DRIVER === "s3"
    ? createS3Backend({ bucket: e.S3_BUCKET!, region: e.S3_REGION, endpoint: e.S3_ENDPOINT, accessKeyId: e.S3_ACCESS_KEY_ID!, secretAccessKey: e.S3_SECRET_ACCESS_KEY!, forcePathStyle: e.S3_FORCE_PATH_STYLE })
    : createLocalBackend(e.STORAGE_DIR);
  return cached;
}
