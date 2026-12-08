import { createAuthClient } from "better-auth/react";

/** Tarayıcı tarafı Better Auth istemcisi (aynı origin üzerinden /api/auth). */
export const authClient = createAuthClient();
