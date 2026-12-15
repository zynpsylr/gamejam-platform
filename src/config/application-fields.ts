export const MAX_TRANSCRIPT_BYTES = 10 * 1024 * 1024;
export const APPLICATION_STATUS_LABELS = { SUBMITTED: "Başvuru alındı", UNDER_REVIEW: "İnceleniyor", ACCEPTED: "Kabul edildi", WAITLISTED: "Yedek liste", REJECTED: "Kabul edilmedi" } as const;
export const STUDENT_STATUS_LABELS = { PENDING: "Öğrencilik kontrolü bekleniyor", VERIFIED: "Öğrencilik doğrulandı", REJECTED: "Öğrencilik doğrulanamadı" } as const;
export const DEFAULT_APPLICATION_FIELDS = [
  { key: "github", label: "GitHub profil adresi", type: "TEXT", required: false, sortOrder: 10 },
  { key: "portfolio", label: "Portfolyo adresi", type: "TEXT", required: false, sortOrder: 20 },
  { key: "hasGameExperience", label: "Daha önce oyun geliştirdin mi?", type: "BOOLEAN", required: false, sortOrder: 30 },
  { key: "technologies", label: "Bildiğin teknoloji ve araçlar", type: "LONG_TEXT", required: false, sortOrder: 40 },
  { key: "motivation", label: "Katılım motivasyonun", type: "LONG_TEXT", required: false, sortOrder: 50 },
] as const;
export const OPTIONAL_APPLICATION_KEYS = DEFAULT_APPLICATION_FIELDS.map(f => f.key);
export const RESERVED_APPLICATION_KEYS = ["fullName", "studentNumber", "email", "phone", "facultyId", "departmentId", "departmentName", "grade", "gpa", "category", "transcript", "version"];
export type FormFieldDefinition = { id: string; key: string; label: string; type: "TEXT" | "LONG_TEXT" | "SELECT" | "BOOLEAN" | "NUMBER"; required: boolean; isActive: boolean; options: string[]; sortOrder: number };
export const CATEGORY_LABELS = { PROGRAMMER: "Programcı", DESIGNER: "Tasarımcı" } as const;
export const ADMISSION_STATUS_LABELS = { INVITED: "Davet bekliyor", CONFIRMED: "Katılım onaylandı", DECLINED: "Davet reddedildi", EXPIRED: "Davet süresi doldu" } as const;
export const DECISION_LABELS = { ACCEPTED: "Asil", WAITLISTED: "Yedek", REJECTED: "Ret" } as const;
