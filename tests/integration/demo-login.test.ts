import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_ACCOUNTS } from "@/config/demo-accounts";
import { auth } from "@/lib/auth";
import { loadActor } from "@/lib/authorization";
import { db } from "@/lib/db";
import * as envModule from "@/lib/env";
import { ForbiddenError } from "@/lib/errors";
import { createUser, resendActivation, setSystemAdmin, setUserActive, updateUser } from "@/modules/users/service";
import { getUserDetail, listUsers } from "@/modules/users/queries";
import { resetDatabase } from "../helpers/factories";

const realEnv = envModule.env();
const setEnv = (values: Partial<envModule.Env>) => vi.spyOn(envModule, "env").mockReturnValue({ ...realEnv, ...values });

const demo = (role: string) => DEMO_ACCOUNTS.find((a) => a.role === role)!;
const demoSignIn = (role: string) =>
  auth.handler(new Request("http://localhost:3100/api/auth/demo/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3100" },
    body: JSON.stringify({ role }),
  }));

async function createDemoUser(role: string) {
  return db.user.create({ data: { name: demo(role).label, email: demo(role).email, roles: role === "SYSTEM_ADMIN" ? { create: { role: "SYSTEM_ADMIN" } } : undefined } });
}

describe("demo hesapları", () => {
  beforeEach(resetDatabase);
  afterEach(() => vi.restoreAllMocks());

  it("altı rolün her biri için bir hesap vardır", () => {
    expect(DEMO_ACCOUNTS.map((a) => a.role)).toEqual(["SYSTEM_ADMIN", "ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "PARTICIPANT"]);
  });

  it("DEMO_LOGIN kapalıyken tek tıkla giriş 'bulunamadı' döner ve oturum açmaz", async () => {
    await createDemoUser("SYSTEM_ADMIN");
    expect((await demoSignIn("SYSTEM_ADMIN")).status).toBe(404);
    expect(await db.session.count()).toBe(0);
  });

  it("DEMO_LOGIN açıkken seçilen rolün hesabıyla oturum açar ve denetim kaydı bırakır", async () => {
    setEnv({ DEMO_LOGIN: true });
    const user = await createDemoUser("JURY");
    const response = await demoSignIn("JURY");
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("session_token");
    expect((await db.session.findFirstOrThrow()).userId).toBe(user.id);
    expect(await db.auditLog.count({ where: { action: "user.demo_signed_in", entityId: user.id } })).toBe(1);
  });

  it("listede olmayan rol, eksik veya pasif hesapla oturum açılmaz", async () => {
    setEnv({ DEMO_LOGIN: true });
    expect((await demoSignIn("APPLICANT")).status).toBe(400);
    expect((await demoSignIn("ORGANIZER")).status).toBe(404);
    const user = await createDemoUser("JURY");
    await db.user.update({ where: { id: user.id }, data: { isActive: false } });
    expect((await demoSignIn("JURY")).status).toBe(404);
    expect(await db.session.count()).toBe(0);
  });

  it("üretimde DEMO_LOGIN kapatılınca açık kalan demo oturumları da geçersizdir, gerçek hesaplar etkilenmez", async () => {
    const demoUser = await createDemoUser("ORGANIZER");
    const real = await db.user.create({ data: { name: "Gerçek", email: "gercek@example.edu.tr" } });
    setEnv({ APP_ENV: "production", DEMO_LOGIN: true });
    expect(await loadActor(demoUser.id)).not.toBeNull();
    setEnv({ APP_ENV: "production", DEMO_LOGIN: false });
    expect(await loadActor(demoUser.id)).toBeNull();
    expect(await loadActor(real.id)).not.toBeNull();
  });

  it("üretimde DEMO_LOGIN kapalıyken demo hesabı şifreyle de oturum açamaz", async () => {
    const demoUser = await createDemoUser("ORGANIZER");
    setEnv({ APP_ENV: "production", DEMO_LOGIN: false });
    const ctx = await auth.$context;
    await expect(ctx.internalAdapter.createSession(demoUser.id)).rejects.toThrow();
    expect(await db.session.count()).toBe(0);
  });

  it("demo yöneticisi yalnızca sentetik hesapları yönetir; gerçek hesaplara, demo giriş hesaplarına ve gerçek adreslere dokunamaz", async () => {
    const admin = (await loadActor((await createDemoUser("SYSTEM_ADMIN")).id))!;
    const jury = await createDemoUser("JURY");
    const real = await db.user.create({ data: { name: "Site Sahibi", email: "sahip@example.edu.tr", roles: { create: { role: "SYSTEM_ADMIN" } } } });
    for (const target of [real, jury]) {
      await expect(setUserActive(admin, target.id, false)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(setSystemAdmin(admin, target.id, true)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(setSystemAdmin(admin, target.id, false)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(updateUser(admin, target.id, { name: "Değişti" })).rejects.toBeInstanceOf(ForbiddenError);
      await expect(resendActivation(admin, target.id)).rejects.toBeInstanceOf(ForbiddenError);
    }
    await expect(createUser(admin, { name: "Dış Kişi", email: "biri@example.com", isSystemAdmin: true })).rejects.toBeInstanceOf(ForbiddenError);
    expect(await db.user.count({ where: { email: "biri@example.com" } })).toBe(0);

    const { user } = await createUser(admin, { name: "Deneme Kişisi", email: "deneme@kamp.test" });
    expect((await setUserActive(admin, user.id, false)).isActive).toBe(false);
  });

  it("demo yöneticisi gerçek e-posta adreslerini görmez ve adresle arayamaz; gerçek yönetici görür", async () => {
    const admin = (await loadActor((await createDemoUser("SYSTEM_ADMIN")).id))!;
    const owner = await db.user.create({ data: { name: "Site Sahibi", email: "sahip@example.edu.tr", roles: { create: { role: "SYSTEM_ADMIN" } } } });
    const list = await listUsers(admin, { page: 1, q: undefined, status: undefined });
    expect(list.total).toBe(2);
    expect(JSON.stringify(list)).not.toContain("sahip@");
    expect((await listUsers(admin, { page: 1, q: "sahip@", status: undefined })).total).toBe(0);
    expect((await getUserDetail(admin, owner.id)).email).not.toContain("sahip@");
    const ownerActor = (await loadActor(owner.id))!;
    expect(JSON.stringify(await listUsers(ownerActor, { page: 1, q: undefined, status: undefined }))).toContain("sahip@example.edu.tr");
  });
});
