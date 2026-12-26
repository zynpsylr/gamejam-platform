"use client";

import { useState } from "react";
import { withDirectUpload } from "@/lib/direct-upload";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import {
  addCommentAction, hideCommentAction, moderateMediaAction, removeTagAction, removeTeamTagAction, reportContentAction, resolveReportAction, saveAlbumAction, tagTeamAction, tagUserAction, toggleLikeAction, uploadMediaAction,
} from "@/modules/media/actions";

type EventOption = { id: string; name: string; mediaAlbums: { id: string; title: string }[] };

export function MediaUploadForm({ events }: { events: EventOption[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const albums = events.find((e) => e.id === eventId)?.mediaAlbums ?? [];
  return (
    <AdminForm label="Paylaş" submit={async (d) => uploadMediaAction(await withDirectUpload(d, { purpose: "image" }))}>
      <div className="grid gap-3 md:grid-cols-3">
        <FormField id="media-event" label="Etkinlik"><select id="media-event" name="eventId" className={selectClass} value={eventId} onChange={(e) => setEventId(e.target.value)}>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></FormField>
        <FormField id="media-album" label="Albüm"><select id="media-album" name="albumId" className={selectClass} defaultValue=""><option value="">Albümsüz</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></FormField>
        <FormField id="media-visibility" label="Görünürlük"><select id="media-visibility" name="visibility" className={selectClass} defaultValue="PUBLIC"><option value="PUBLIC">Herkese açık galeri</option><option value="MEMBERS">Yalnızca etkinlik üyeleri</option></select></FormField>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="media-image" label="Fotoğraf" hint="PNG, JPEG veya WebP; en fazla 5 MB. Konum gibi meta veriler silinir."><Input id="media-image" name="image" type="file" accept="image/png,image/jpeg,image/webp" /></FormField>
        <FormField id="media-video" label="veya video bağlantısı" hint="YouTube veya Vimeo."><Input id="media-video" name="videoUrl" type="url" maxLength={500} /></FormField>
      </div>
      <FormField id="media-caption" label="Açıklama"><Input id="media-caption" name="caption" maxLength={300} /></FormField>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showOnWall" defaultChecked />Büyük ekran paylaşım duvarında gösterilebilir</label>
      <p className="text-xs text-muted-foreground">Organizatör dışındaki üyelerin paylaşımları onaylandıktan sonra yayınlanır.</p>
    </AdminForm>
  );
}

type Album = { id: string; title: string; description: string | null; visibility: "PUBLIC" | "MEMBERS"; sortOrder: number; isArchived: boolean };
export function AlbumForm({ eventId, album, disabled }: { eventId: string; album?: Album; disabled: boolean }) {
  const key = album?.id ?? "new";
  return (
    <AdminForm disabled={disabled} label={album ? "Albümü kaydet" : "Albüm oluştur"} submit={(d) => saveAlbumAction(eventId, album?.id ?? null, { title: d.get("title"), description: d.get("description"), visibility: d.get("visibility"), sortOrder: d.get("sortOrder"), isArchived: d.get("isArchived") === "on" })}>
      <div className="grid gap-3 md:grid-cols-[1fr_14rem_6rem]">
        <FormField id={"album-title-" + key} label="Albüm"><Input id={"album-title-" + key} name="title" required minLength={2} maxLength={100} defaultValue={album?.title} /></FormField>
        <FormField id={"album-vis-" + key} label="Görünürlük"><select id={"album-vis-" + key} name="visibility" className={selectClass} defaultValue={album?.visibility ?? "PUBLIC"}><option value="PUBLIC">Herkese açık</option><option value="MEMBERS">Yalnızca üyeler</option></select></FormField>
        <FormField id={"album-order-" + key} label="Sıra"><Input id={"album-order-" + key} name="sortOrder" type="number" min={0} max={1000} defaultValue={album?.sortOrder ?? 10} /></FormField>
      </div>
      <FormField id={"album-desc-" + key} label="Açıklama"><Input id={"album-desc-" + key} name="description" maxLength={500} defaultValue={album?.description ?? ""} /></FormField>
      {album ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isArchived" defaultChecked={album.isArchived} />Arşivle (yeni yükleme alınmaz, galeriden kalkar)</label> : null}
    </AdminForm>
  );
}

export function ModerateButtons({ eventId, itemId, status, showOnWall }: { eventId: string; itemId: string; status: string; showOnWall: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "APPROVED" ? <ActionButton variant="default" action={() => moderateMediaAction(eventId, itemId, { status: "APPROVED", showOnWall })} label="Onayla" /> : null}
      {status !== "HIDDEN" ? <ActionButton variant="outline" action={() => moderateMediaAction(eventId, itemId, { status: "HIDDEN", showOnWall })} label="Gizle" /> : null}
      {status === "APPROVED" ? <ActionButton variant="ghost" action={() => moderateMediaAction(eventId, itemId, { status: "APPROVED", showOnWall: !showOnWall })} label={showOnWall ? "Duvardan kaldır" : "Duvarda göster"} /> : null}
    </div>
  );
}

export function LikeButton({ itemId, liked, count }: { itemId: string; liked: boolean; count: number }) {
  return <ActionButton variant={liked ? "default" : "outline"} action={() => toggleLikeAction(itemId)} label={`${liked ? "Beğendin" : "Beğen"} · ${count}`} />;
}
export function CommentForm({ itemId }: { itemId: string }) {
  return (
    <AdminForm label="Yorum yap" submit={(d) => addCommentAction(itemId, { body: d.get("body") })}>
      <FormField id="comment-body" label="Yorum"><Textarea id="comment-body" name="body" required minLength={2} maxLength={1000} rows={2} /></FormField>
    </AdminForm>
  );
}
export function HideCommentButton({ itemId, commentId }: { itemId: string; commentId: string }) {
  return <ActionButton variant="ghost" action={() => hideCommentAction(itemId, commentId)} label="Gizle" />;
}
export function TagForm({ itemId, members }: { itemId: string; members: { id: string; name: string }[] }) {
  return (
    <AdminForm label="Etiketle" submit={(d) => tagUserAction(itemId, { userId: d.get("userId") })}>
      <FormField id="tag-user" label="Kişi"><select id="tag-user" name="userId" className={selectClass}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></FormField>
    </AdminForm>
  );
}
export function TeamTagForm({ itemId, teams }: { itemId: string; teams: { id: string; name: string }[] }) {
  return (
    <AdminForm label="Takımı etiketle" submit={(d) => tagTeamAction(itemId, { teamId: d.get("teamId") })}>
      <FormField id="tag-team" label="Takım"><select id="tag-team" name="teamId" className={selectClass}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FormField>
    </AdminForm>
  );
}
export function RemoveTeamTagButton({ itemId, teamId }: { itemId: string; teamId: string }) {
  return <ActionButton variant="ghost" action={() => removeTeamTagAction(itemId, teamId)} label="Kaldır" />;
}
export function RemoveTagButton({ itemId, userId, label }: { itemId: string; userId: string; label: string }) {
  return <ActionButton variant="ghost" action={() => removeTagAction(itemId, userId)} label={label} />;
}
export function ReportForm({ itemId, commentId, label = "İçeriği bildir" }: { itemId: string; commentId?: string; label?: string }) {
  const key = commentId ?? "item";
  return (
    <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">{label}</summary>
      <div className="mt-2"><AdminForm label="Bildir" submit={(d) => reportContentAction(itemId, { reason: d.get("reason"), commentId: commentId ?? "" })}>
        <FormField id={"report-" + key} label="Neden?"><Input id={"report-" + key} name="reason" required minLength={5} maxLength={500} /></FormField>
      </AdminForm></div>
    </details>
  );
}
export function ResolveReportButtons({ eventId, reportId }: { eventId: string; reportId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton variant="default" action={() => resolveReportAction(eventId, reportId, { action: "HIDE", resolution: "İçerik gizlendi." })} label="İçeriği gizle" />
      <ActionButton variant="outline" action={() => resolveReportAction(eventId, reportId, { action: "DISMISS", resolution: "Kurallara aykırı bulunmadı." })} label="Reddet" />
    </div>
  );
}
