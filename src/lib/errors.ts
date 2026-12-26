/**
 * Uygulama hataları. `message` kullanıcıya gösterilebilir Türkçe metindir;
 * beklenmeyen hatalar (AppError olmayan) kullanıcıya asla ham haliyle iletilmez.
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string = "APP_ERROR",
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Bu işlem için giriş yapmalısınız.") {
    super(message, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Bu işlem için yetkiniz yok.") {
    super(message, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Kayıt bulunamadı.") {
    super(message, "NOT_FOUND");
  }
}

export class ValidationError extends AppError {
  constructor(message = "Girilen bilgileri kontrol edin.", fieldErrors?: Record<string, string[]>) {
    super(message, "VALIDATION", fieldErrors);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Bu kayıt başka bir işlemle çakışıyor.") {
    super(message, "CONFLICT");
  }
}

/** Gerekli bir yardımcı servis (ör. virüs tarayıcı) geçici olarak çalışmıyor. */
export class ServiceUnavailableError extends AppError {
  constructor(message = "Bu işlem şu anda yapılamıyor. Biraz sonra yeniden deneyin.") {
    super(message, "SERVICE_UNAVAILABLE");
  }
}

/** Prisma benzersizlik ihlali (P2002) mi? */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "P2002";
}
