const CHUNK = 256 * 1024;

/** Dosyayı parça parça gönderir. Vercel, akış olmayan yanıtları 4,5 MB ile sınırlar. */
export function streamBytes(bytes: Uint8Array): ReadableStream<Uint8Array<ArrayBuffer>> {
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(new Uint8Array(bytes.subarray(offset, offset + CHUNK)));
      offset += CHUNK;
    },
  });
}
