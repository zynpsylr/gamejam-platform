"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UploadError, withDirectUpload } from "@/lib/direct-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { FormField } from "@/components/shared/form-field";
import { AdminForm } from "@/components/forms/application-admin-forms";
import { ActionButton, selectClass } from "@/components/forms/training-forms";
import {
  addLinkVersionAction, addScreenshotAction, overrideFinalVersionAction, removeScreenshotAction, reviewPublicationAction, saveGameInfoAction, saveGameRolesAction, setGameCoverAction, submitFinalVersionAction,
} from "@/modules/games/actions";
import { PUBLISH_LABELS } from "@/modules/games/schemas";

type GameValues = { title: string; summary: string | null; description: string | null; genre: string | null; engine: string | null; technologies: string[]; controls: string | null; githubUrl: string | null; videoUrl: string | null; downloadUrl: string | null; version: number };

/** Öneri listesi; takım başka bir tür de yazabilir. */
const GENRE_SUGGESTIONS = ["Platform", "Bulmaca", "Aksiyon", "Macera", "Yarış", "Strateji", "Simülasyon", "Rol yapma", "Korku", "Arcade"];

export function GameRolesForm({ teamId, members }: { teamId: string; members: { gameRole: string | null; user: { id: string; name: string } }[] }) {
  return (
    <AdminForm label="Görevleri kaydet" submit={(d) => saveGameRolesAction(teamId, { roles: Object.fromEntries(members.map((m) => [m.user.id, String(d.get("role_" + m.user.id) ?? "")])) })}>
      <div className="grid gap-3 md:grid-cols-2">
        {members.map((m) => (
          <FormField key={m.user.id} id={"game-role-" + m.user.id} label={m.user.name}><Input id={"game-role-" + m.user.id} name={"role_" + m.user.id} maxLength={60} placeholder="Oynanış programlama, çizim, ses…" defaultValue={m.gameRole ?? ""} /></FormField>
        ))}
      </div>
    </AdminForm>
  );
}

export function GameInfoForm({ teamId, game, disabled }: { teamId: string; game: GameValues | null; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label={game ? "Oyun bilgilerini kaydet" : "Oyun kaydını oluştur"} submit={(d) => saveGameInfoAction(teamId, {
      title: d.get("title"), summary: d.get("summary"), description: d.get("description"), genre: d.get("genre"), engine: d.get("engine"), technologies: d.get("technologies"),
      controls: d.get("controls"), githubUrl: d.get("githubUrl"), videoUrl: d.get("videoUrl"), downloadUrl: d.get("downloadUrl"), version: game?.version ?? 0,
    })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="game-title" label="Oyun adı"><Input id="game-title" name="title" required minLength={2} maxLength={80} defaultValue={game?.title} /></FormField>
        <FormField id="game-summary" label="Kısa tanıtım" hint="Galeri kartında görünür."><Input id="game-summary" name="summary" maxLength={200} defaultValue={game?.summary ?? ""} /></FormField>
        <FormField id="game-genre" label="Tür"><Input id="game-genre" name="genre" maxLength={40} list="game-genres" placeholder="Platform, bulmaca, yarış…" defaultValue={game?.genre ?? ""} /></FormField>
        <datalist id="game-genres">{GENRE_SUGGESTIONS.map((g) => <option key={g} value={g} />)}</datalist>
        <FormField id="game-engine" label="Oyun motoru"><Input id="game-engine" name="engine" maxLength={60} placeholder="Godot, Unity, Phaser…" defaultValue={game?.engine ?? ""} /></FormField>
        <FormField id="game-tech" label="Teknolojiler" hint="Virgülle ayırın."><Input id="game-tech" name="technologies" maxLength={300} defaultValue={game?.technologies.join(", ") ?? ""} /></FormField>
        <FormField id="game-github" label="GitHub deposu"><Input id="game-github" name="githubUrl" type="url" maxLength={500} placeholder="https://github.com/takim/oyun" defaultValue={game?.githubUrl ?? ""} /></FormField>
        <FormField id="game-video" label="Tanıtım videosu (YouTube/Vimeo)"><Input id="game-video" name="videoUrl" type="url" maxLength={500} defaultValue={game?.videoUrl ?? ""} /></FormField>
        <FormField id="game-download" label="Masaüstü indirme sayfası (isteğe bağlı)" hint="itch.io veya GitHub Releases gibi harici bir sayfa. Çalıştırılabilir dosyalar bu sunucuya yüklenmez."><Input id="game-download" name="downloadUrl" type="url" maxLength={500} defaultValue={game?.downloadUrl ?? ""} /></FormField>
        <FormField id="game-controls" label="Kontroller"><Textarea id="game-controls" name="controls" rows={2} maxLength={1000} placeholder="Ok tuşları: hareket, Boşluk: zıpla" defaultValue={game?.controls ?? ""} /></FormField>
      </div>
      <FormField id="game-desc" label="Açıklama"><Textarea id="game-desc" name="description" rows={5} maxLength={6000} defaultValue={game?.description ?? ""} /></FormField>
    </AdminForm>
  );
}

type UploadResult = { ok: true; data: { number: number } } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/** fetch yükleme ilerlemesini bildirmediği için XMLHttpRequest kullanılır. */
function postWithProgress(url: string, body: FormData, onProgress: (percent: number) => void) {
  return new Promise<UploadResult>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    request.onload = () => { try { resolve(JSON.parse(request.responseText) as UploadResult); } catch { resolve({ ok: false, error: "Yükleme tamamlanamadı." }); } };
    request.onerror = () => reject(new Error("network"));
    request.send(body);
  });
}

/** HTML5 derleme yükleme. Büyük dosyalar için server action yerine ayrı rotaya gönderilir; sonuç aynı ActionResult biçimindedir. */
export function VersionUploadForm({ teamId, disabled }: { teamId: string; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  return (
    <form
      className="grid gap-4 border bg-card p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true); setProgress(0); setNotice(null);
        try {
          const original = new FormData(form);
          const data = await withDirectUpload(original, { purpose: "game", teamId }, setProgress);
          const result = await postWithProgress(`/api/teams/${teamId}/game/versions`, data, data === original ? setProgress : () => {});
          setNotice({ ok: !!result.ok, text: result.ok ? `${result.data.number}. sürüm yüklendi. Kontrol ettikten sonra nihai teslim olarak seçin.` : result.fieldErrors?.archive?.[0] ?? result.error });
          if (result.ok) { form.reset(); router.refresh(); }
        } catch (error) {
          setNotice({ ok: false, text: error instanceof UploadError ? error.message : "Yükleme tamamlanamadı. Bağlantınızı kontrol edin." });
        } finally { setBusy(false); }
      }}
    >
      <fieldset disabled={disabled || busy} className="grid gap-4">
        <FormField id="build-archive" label="HTML5 derlemesi (.zip)" hint="En fazla 80 MB. Kökte veya tek klasörde index.html olmalı. Yalnızca web dosyaları (html, js, wasm, görsel, ses, font…) kabul edilir.">
          <Input id="build-archive" name="archive" type="file" accept=".zip,application/zip" required />
        </FormField>
        <FormField id="build-notes" label="Sürüm notu (isteğe bağlı)"><Input id="build-notes" name="notes" maxLength={1000} placeholder="Ses efektleri eklendi" /></FormField>
        <Button type="submit" disabled={disabled || busy}>{busy ? (progress < 100 ? `Yükleniyor… %${progress}` : "Doğrulanıyor…") : "Sürümü yükle"}</Button>
        {busy ? <progress aria-label="Yükleme ilerlemesi" className="h-3 w-full accent-primary" max={100} value={progress} /> : null}
      </fieldset>
      {notice ? <Alert tone={notice.ok ? "success" : "danger"}>{notice.text}</Alert> : null}
    </form>
  );
}

/** Harici sayfada yayınlanan oyunun teslimi (Unity, Godot, Unreal…). */
export function LinkVersionForm({ teamId, disabled }: { teamId: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Bağlantıyı ekle" submit={(d) => addLinkVersionAction(teamId, { externalUrl: d.get("externalUrl"), notes: d.get("notes") })}>
      <FormField id="link-url" label="Oyun sayfası bağlantısı" hint="Unity, Godot veya başka bir motorla yapıp itch.io ya da GitHub Releases'te yayınladığınız oyunun adresi."><Input id="link-url" name="externalUrl" type="url" required maxLength={500} placeholder="https://takim.itch.io/oyun" /></FormField>
      <FormField id="link-notes" label="Bağlantı notu (isteğe bağlı)"><Input id="link-notes" name="notes" maxLength={1000} placeholder="Windows ve tarayıcı sürümü" /></FormField>
    </AdminForm>
  );
}

export function SubmitFinalButton({ teamId, versionId, label }: { teamId: string; versionId: string; label: string }) {
  return <ActionButton variant="default" action={() => submitFinalVersionAction(teamId, { versionId })} label={label} />;
}

export function CoverForm({ teamId, disabled }: { teamId: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Kapağı yükle" submit={async (d) => setGameCoverAction(teamId, await withDirectUpload(d, { purpose: "image" }))}>
      <FormField id="cover-image" label="Kapak görseli" hint="PNG, JPEG veya WebP; en fazla 5 MB. Sunucuda yeniden kodlanır, meta veriler silinir."><Input id="cover-image" name="image" type="file" accept="image/png,image/jpeg,image/webp" required /></FormField>
    </AdminForm>
  );
}

export function ScreenshotForm({ teamId, disabled }: { teamId: string; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Ekran görüntüsü ekle" submit={async (d) => addScreenshotAction(teamId, await withDirectUpload(d, { purpose: "image" }))}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id="shot-image" label="Görsel"><Input id="shot-image" name="image" type="file" accept="image/png,image/jpeg,image/webp" required /></FormField>
        <FormField id="shot-caption" label="Açıklama (isteğe bağlı)"><Input id="shot-caption" name="caption" maxLength={150} /></FormField>
      </div>
    </AdminForm>
  );
}
export function RemoveScreenshotButton({ teamId, screenshotId }: { teamId: string; screenshotId: string }) {
  return <ActionButton variant="ghost" action={() => removeScreenshotAction(teamId, screenshotId)} label="Kaldır" />;
}

const NEXT_STATUS: Record<keyof typeof PUBLISH_LABELS, { value: string; label: string }[]> = {
  PENDING: [{ value: "APPROVED", label: "Yayınla" }, { value: "REJECTED", label: "Reddet" }],
  REJECTED: [{ value: "APPROVED", label: "Yayınla" }, { value: "PENDING", label: "Yeniden incelemeye al" }],
  APPROVED: [{ value: "HIDDEN", label: "Galeriden gizle" }],
  HIDDEN: [{ value: "APPROVED", label: "Yeniden yayınla" }],
};

export function PublicationForm({ eventId, gameId, status, version, disabled }: { eventId: string; gameId: string; status: keyof typeof PUBLISH_LABELS; version: number; disabled: boolean }) {
  const options = NEXT_STATUS[status];
  return (
    <AdminForm disabled={disabled} label="Yayın kararını kaydet" submit={(d) => reviewPublicationAction(eventId, gameId, { status: d.get("status"), note: d.get("note"), version })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id={"pub-status-" + gameId} label="Karar"><select id={"pub-status-" + gameId} name="status" className={selectClass}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></FormField>
        <FormField id={"pub-note-" + gameId} label="Not" hint="Reddetmede zorunlu; takıma e-postayla iletilir."><Input id={"pub-note-" + gameId} name="note" maxLength={1000} /></FormField>
      </div>
    </AdminForm>
  );
}

export function OverrideFinalForm({ eventId, gameId, versions, disabled }: { eventId: string; gameId: string; versions: { id: string; number: number }[]; disabled: boolean }) {
  return (
    <AdminForm disabled={disabled} label="Nihai sürümü değiştir" submit={(d) => overrideFinalVersionAction(eventId, gameId, { versionId: d.get("versionId"), reason: d.get("reason") })}>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField id={"override-version-" + gameId} label="Sürüm"><select id={"override-version-" + gameId} name="versionId" className={selectClass}>{versions.map((v) => <option key={v.id} value={v.id}>{v.number}. sürüm</option>)}</select></FormField>
        <FormField id={"override-reason-" + gameId} label="Gerekçe" hint="Denetim kaydına yazılır."><Input id={"override-reason-" + gameId} name="reason" required minLength={10} maxLength={500} /></FormField>
      </div>
    </AdminForm>
  );
}
