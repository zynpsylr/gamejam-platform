import { z } from "zod";

const name = z.string().trim().min(2, "Ad soyad en az 2 karakter olmalı.").max(120);

export const createUserSchema = z.object({
  name,
  email: z.email("Geçerli bir e-posta girin.").transform((value) => value.trim().toLowerCase()),
  isSystemAdmin: z.boolean().default(false),
});
export type CreateUserInput = z.input<typeof createUserSchema>;

export const updateUserSchema = z.object({ name });
export type UpdateUserInput = z.input<typeof updateUserSchema>;

export const userListFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type UserListFilter = z.infer<typeof userListFilterSchema>;
