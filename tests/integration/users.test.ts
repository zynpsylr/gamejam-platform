import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { auth, createActivationToken } from "@/lib/auth";
import * as mail from "@/lib/mail";
import { ConflictError, ValidationError } from "@/lib/errors";
import { bootstrapAdmin, createUser, resendActivation, setSystemAdmin, setUserActive } from "@/modules/users/service";
import { createActor, resetDatabase } from "../helpers/factories";

const PASSWORD = "Guclu-Sifre-2027!";

async function signIn(email: string, password = PASSWORD) {
  return auth.api.signInEmail({ body: { email, password } });
}

describe("kullanıcı yönetimi ve hesap aktivasyonu", () => {
  beforeEach(resetDatabase);
  afterEach(() => vi.restoreAllMocks());

  it("yönetici kullanıcı oluşturur; SMTP yoksa e-posta gönderilmiş sayılmaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const { user, emailStatus } = await createUser(admin, { name: "Deniz Eğitmen", email: "Deniz@Kamp.TEST" });
    expect(user.email).toBe("deniz@kamp.test");
    expect(emailStatus).toBe("not_configured");
    expect(await db.account.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.auditLog.count({ where: { entityId: user.id, action: "user.created" } })).toBe(1);
  });

  it("aynı e-postayla ikinci kullanıcı oluşturulamaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    await createUser(admin, { name: "Bir", email: "ayni@kamp.test" });
    await expect(createUser(admin, { name: "İki", email: "AYNI@kamp.test" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("e-posta gönderimi başarısız olsa da kullanıcı oluşturma geri alınmaz", async () => {
    vi.spyOn(mail, "sendMail").mockRejectedValue(new Error("SMTP bağlantı hatası"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const { user, emailStatus } = await createUser(admin, { name: "Ece Jüri", email: "ece@kamp.test" });
    expect(emailStatus).toBe("failed");
    expect(mail.sendMail).toHaveBeenCalledWith(expect.objectContaining({ subject: "Balıkesir Game Jam hesabınızı etkinleştirin" }));
    expect(await db.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect(await db.auditLog.count({ where: { entityId: user.id, action: "user.activation_email_failed" } })).toBe(1);
  });

  it("aktivasyon bağlantısı ilk şifreyi belirler, tek kullanımlıktır ve e-postayı doğrular", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const { user } = await createUser(admin, { name: "Mert", email: "mert@kamp.test" });
    await expect(signIn(user.email)).rejects.toThrow();

    const token = await createActivationToken(user.id);
    await auth.api.resetPassword({ body: { token, newPassword: PASSWORD } });

    const session = await signIn(user.email);
    expect(session.user.email).toBe(user.email);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerified).toBe(true);
    await expect(auth.api.resetPassword({ body: { token, newPassword: "Baska-Sifre-2027!" } })).rejects.toThrow();
    await expect(resendActivation(admin, user.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("süresi dolmuş aktivasyon bağlantısı kullanılamaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const { user } = await createUser(admin, { name: "Zeki", email: "zeki@kamp.test" });
    const token = await createActivationToken(user.id);
    await db.verification.updateMany({ where: { value: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(auth.api.resetPassword({ body: { token, newPassword: PASSWORD } })).rejects.toThrow();
    expect(await db.account.count({ where: { userId: user.id } })).toBe(0);
  });

  it("pasifleştirme açık oturumları siler ve yeniden girişi engeller", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    const { user } = await createUser(admin, { name: "Pasif Olacak", email: "pasif@kamp.test" });
    await auth.api.resetPassword({ body: { token: await createActivationToken(user.id), newPassword: PASSWORD } });
    await signIn(user.email);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(1);

    await setUserActive(admin, user.id, false);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    await expect(signIn(user.email)).rejects.toThrow(/aktif değil/);

    await setUserActive(admin, user.id, true);
    await expect(signIn(user.email)).resolves.toMatchObject({ user: { email: user.email } });
  });

  it("yönetici kendini pasifleştiremez ve son aktif yönetici rolü kaldırılamaz", async () => {
    const admin = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    await expect(setUserActive(admin, admin.id, false)).rejects.toBeInstanceOf(ConflictError);
    await expect(setSystemAdmin(admin, admin.id, false)).rejects.toBeInstanceOf(ConflictError);

    const other = await createActor({ globalRoles: ["SYSTEM_ADMIN"] });
    await setSystemAdmin(admin, other.id, false);
    expect(await db.userRole.count({ where: { userId: other.id } })).toBe(0);
  });

  it("genel kayıt kapalıdır", async () => {
    await expect(auth.api.signUpEmail({ body: { name: "Yabancı", email: "yabanci@kamp.test", password: PASSWORD } })).rejects.toThrow();
    expect(await db.user.count({ where: { email: "yabanci@kamp.test" } })).toBe(0);
  });

  it("ilk yönetici komutu yalnızca aktif yönetici yokken çalışır; bağlantı şifre belirletir", async () => {
    const { user, activationUrl } = await bootstrapAdmin({ name: "İlk Yönetici", email: "Yonetici@Kamp.test" });
    expect(await db.userRole.count({ where: { userId: user.id, role: "SYSTEM_ADMIN" } })).toBe(1);
    await auth.api.resetPassword({ body: { token: new URL(activationUrl).searchParams.get("token")!, newPassword: PASSWORD } });
    expect((await signIn("yonetici@kamp.test")).user.id).toBe(user.id);
    await expect(bootstrapAdmin({ name: "İkinci", email: "ikinci@kamp.test" })).rejects.toBeInstanceOf(ConflictError);
    expect(await db.user.count()).toBe(1);
    await expect(bootstrapAdmin({ name: "", email: "x" })).rejects.toThrow();
  });
});
