# Sunucu arayüzü (server action ve route handler)

Uygulamanın ayrı bir REST API'si yoktur. Formlar Next.js **server action** çağırır; dosya indirme, oyun oynatma ve büyük yüklemeler **route handler** ile yapılır. Tüm uç noktalar oturumu sunucuda okur ve yetkiyi `service.ts`/`queries.ts` içinde kontrol eder (bkz. AUTHORIZATION.md).

## Server action sözleşmesi

Her modülde `src/modules/<modül>/actions.ts`:

1. Girdi Zod şemasıyla (`schemas.ts`) doğrulanır; aynı şema formda da kullanılır.
2. Servis çağrılır. Servis yetkiyi kontrol eder, transaction içinde yazar, kritik değişikliği aynı transaction'da `audit_logs` tablosuna yazar.
3. `ActionResult` döner: `{ ok: true, message?, data? }` veya `{ ok: false, error, fieldErrors? }`. Hata metinleri Türkçe ve kullanıcıya uygundur; stack trace veya veritabanı hatası dönmez (`src/lib/action.ts`, `src/lib/errors.ts`).

Server action'lar Next.js tarafından CSRF'e karşı Origin kontrolüyle korunur. Eşzamanlı düzenlemelerde `version` alanı ile iyimser kilit uygulanır; eski sürümle gelen istek "başka biri değiştirdi" hatası alır.

| Modül | Action'lar |
| --- | --- |
| users | createUserAction, updateUserAction, setUserActiveAction, setSystemAdminAction, resendActivationAction, updateOwnProfileAction, changeOwnPasswordAction |
| events | createEventAction, updateEventGeneralAction, updateEventDatesAction, updateEventSettingsAction, updateEventThemeAction, updateEventScheduleAction, changePublishStatusAction, changePhaseAction, addFaqAction, updateFaqAction, deleteFaqAction, addMemberAction, setMemberVisibilityAction, removeMemberAction |
| applications | requestApplicationAccessAction, verifyApplicationAccessAction, submitApplicationAction, leaveApplicationAction, saveApplicationSettingsAction, saveApplicationFieldAction, saveAcademicCatalogAction, reviewStudentStatusAction, publishApplicationResultAction |
| admissions | saveCriterionAction, saveAdmissionRulesAction, saveReviewAction, setManualDecisionAction, publishRankedResultsAction, inviteFromWaitlistAction, respondToAdmissionAction |
| trainings | createTrainingAction, updateTrainingAction, cancelTrainingAction, completeTrainingAction, addMaterialAction, setMaterialActiveAction, askQuestionAction, answerQuestionAction, hideQuestionAction, saveFeedbackAction |
| attendance | createSessionAction, openQrAction, closeQrAction, setManualAttendanceAction, checkInAction, sendAttendanceWarningsAction |
| payments | setInstructorRateAction, reportDurationAction, reviewDurationAction, updatePaymentStatusAction |
| teams | saveTeamRulesAction, previewTeamsAction, finalizeTeamsAction, publishTeamsAction, changeMemberAction, updateTeamProfileAction, saveCreativeFieldAction, addDefaultCreativeFieldsAction, saveMyCreativeInputsAction |
| workspace | saveTaskAction, addDevlogAction, hideDevlogAction, createSupportRequestAction, replySupportAction, closeSupportAction, saveCompetitionAction, extendCompetitionAction |
| games | saveGameInfoAction, submitFinalVersionAction, setGameCoverAction, addScreenshotAction, removeScreenshotAction, reviewPublicationAction, overrideFinalVersionAction |
| jury | saveCriterionAction, addDefaultCriteriaAction, setAssignmentAction, assignAllJuryAction, saveEvaluationAction, reopenEvaluationAction, saveAwardAction, publishResultsAction, unpublishResultsAction, castVoteAction |
| announcements | saveAnnouncementAction, publishAnnouncementAction, archiveAnnouncementAction, markNotificationReadAction, markAllNotificationsReadAction, saveEmailTemplateAction, resetEmailTemplateAction, retryFailedEmailsAction |
| media | saveAlbumAction, uploadMediaAction, moderateMediaAction, toggleLikeAction, addCommentAction, hideCommentAction, tagUserAction, removeTagAction, reportContentAction, resolveReportAction |
| certificates | saveTemplateAction, addDefaultTemplatesAction, issueCertificatesAction, revokeCertificateAction |
| sponsors | saveSponsorAction, addDefaultCategoriesAction, saveCategoryAction, addTransactionAction, voidTransactionAction |
| resources | saveEquipmentAction, allocateEquipmentAction, returnEquipmentAction, setWorkspaceAction, saveCateringPlanAction, saveOrgTaskAction, setOrgTaskStatusAction |

`deleteFaqAction` ve `removeScreenshotAction` yalnızca içerik öğesini kaldırır; kalıcı iş kayıtları (başvuru, yoklama, hakediş, değerlendirme, sertifika, bütçe) silinmez, iptal/pasif durumuna alınır.

## Route handler'lar

| Yol | Yöntem | Kim | Ne döner |
| --- | --- | --- | --- |
| `/api/auth/[...all]` | GET, POST | herkes | Better Auth: giriş, çıkış, şifre sıfırlama, oturum. Hız sınırlı. |
| `/api/teams/[id]/game/versions` | POST | takımın aktif üyesi, teslim süresi içinde | HTML5 derleme ZIP'i yükler (en çok 80 MB); içerik, yol ve tür denetiminden sonra yeni sürüm |
| `/play/[versionId]/[token]/[...path]` | GET | imzalı, süreli bağlantıya sahip herkes | Oyun dosyaları; yalnızca `GAMES_ORIGIN` host'unda, sıkı CSP ve sandbox ile |
| `/media/games/[gameId]/[key]` | GET | yayınlanmış oyun için herkes; değilse takım ve yetkili | Oyun kapak ve ekran görüntüleri |
| `/media/items/[id]` | GET | görünürlüğe göre | Galeri fotoğrafı (yeniden kodlanmış, EXIF temizlenmiş) |
| `/media/sponsors/[id]/[key]` | GET | yayınlanmış etkinlikte herkes | Sponsor logosu |
| `/certificates/[id]/pdf` | GET | belge sahibi, etkinlik organizatörü | Sertifika PDF'i (QR'lı; iptal edildiyse "İPTAL" damgalı) |
| `/admin/events/[id]/applications/[applicationId]/files/[fileId]` | GET | etkinlik organizatörü | Transkript PDF (indirme, `no-store`) |
| `/admin/events/[id]/applications/ranking/export` | GET | etkinlik organizatörü | Sıralama CSV |
| `/admin/events/[id]/attendance/export` | GET | etkinlik organizatörü | Yoklama CSV |
| `/admin/events/[id]/payments/export` | GET | etkinlik organizatörü | Hakediş CSV |
| `/admin/events/[id]/reports/export` | GET | etkinlik organizatörü | Etkinlik raporu CSV |
| `/admin/events/[id]/reports/pdf` | GET | etkinlik organizatörü | Etkinlik raporu PDF |
| `/admin/reports/export` | GET | sistem yöneticisi / organizatör (kendi etkinlikleri) | Yıllık karşılaştırma CSV |

CSV dosyaları UTF-8 BOM ve `;` ayırıcı ile Excel'de doğrudan açılır; `= + - @` ile başlayan hücreler formül olarak çalışmasın diye kaçışlanır.
