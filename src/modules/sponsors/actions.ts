"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/action";
import { requireActor } from "@/lib/authorization";
import { receiveUploads } from "@/modules/direct-uploads/service";
import { addDefaultCategories, addTransaction, saveCategory, saveSponsor, voidTransaction } from "./service";

const id = (v: string) => z.uuid().parse(v);
const page = (eventId: string) => revalidatePath("/admin/events/" + eventId + "/sponsors");

export async function saveSponsorAction(eventId: string, sponsorId: string | null, raw: FormData) {
  return runAction(async () => {
    const actor = await requireActor();
    const form = await receiveUploads(raw, "image");
    const logo = form.get("logo");
    await saveSponsor(actor, id(eventId), sponsorId ? id(sponsorId) : null, {
      name: form.get("name"), tier: form.get("tier") ?? "", websiteUrl: form.get("websiteUrl") ?? "", contribution: form.get("contribution"), cashAmount: form.get("cashAmount") ?? "",
      inKindDescription: form.get("inKindDescription") ?? "", isPublic: form.get("isPublic") === "on", isActive: sponsorId ? form.get("isActive") === "on" : true, sortOrder: form.get("sortOrder") ?? 100, version: form.get("version") ?? 0,
    }, logo instanceof File && logo.size ? logo : null);
    page(eventId);
    revalidatePath("/", "layout");
  }, "Sponsor kaydedildi.");
}
export async function addDefaultCategoriesAction(eventId: string) {
  return runAction(async () => { await addDefaultCategories(await requireActor(), id(eventId)); page(eventId); }, "Önerilen kategoriler eklendi.");
}
export async function saveCategoryAction(eventId: string, categoryId: string | null, input: unknown) {
  return runAction(async () => { await saveCategory(await requireActor(), id(eventId), categoryId ? id(categoryId) : null, input); page(eventId); }, "Kategori kaydedildi.");
}
export async function addTransactionAction(eventId: string, input: unknown) {
  return runAction(async () => { await addTransaction(await requireActor(), id(eventId), input); page(eventId); }, "Kayıt eklendi.");
}
export async function voidTransactionAction(eventId: string, transactionId: string, input: unknown) {
  return runAction(async () => { await voidTransaction(await requireActor(), id(transactionId), input); page(eventId); }, "Kayıt iptal edildi.");
}
