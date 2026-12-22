import "server-only";
import { z } from "zod";
import { requireActor, type Actor } from "@/lib/authorization";
import { csvResponse, exportErrorResponse } from "@/lib/csv";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";

/** Etkinlik bazlı CSV dışa aktarma rotası: oturum ve parametre doğrulaması tek yerde. */
export function eventCsvRoute(build: (actor: Actor, eventId: string) => Promise<{ filename: string; body: string }>) {
  return async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
      const { id } = z.object({ id: z.uuid() }).parse(await params);
      const { filename, body } = await build(await requireActor(), id);
      return csvResponse(filename, body);
    } catch (error) {
      return exportErrorResponse(error, { unauthorized: (e) => e instanceof UnauthorizedError, notFound: (e) => e instanceof NotFoundError || e instanceof z.ZodError });
    }
  };
}
