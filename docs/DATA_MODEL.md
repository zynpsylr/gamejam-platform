# Veri modeli

Kaynak: `prisma/schema.prisma` (76 model, 21 migration). Diyagramlar şemadan otomatik çıkarılmıştır; okunabilirlik için alanlar yazılmamış, yalnızca ilişkiler ve yabancı anahtar adı gösterilmiştir. İşlemi yapan kişiyi tutan alanlar (`createdById`, `reviewedById` vb.) diyagramlarda gösterilmez.

Temel ilkeler:

- Neredeyse her iş tablosu `eventId` taşır; yetki etkinlik üyeliği (`EventMembership`) üzerinden etkinlik bazında verilir.
- Kalıcı kayıtlar silinmez: `isActive`, `status` (VOIDED, REVOKED, ARCHIVED, CANCELLED) veya `leftAt` ile pasifleştirilir. Yabancı anahtarların çoğu `onDelete: Restrict`.
- Tutarlılık veritabanında da korunur: kısmi benzersiz indeksler (ör. kişi başı tek aktif takım, tek geçerli sertifika), CHECK kısıtları (tarih sırası, iptal gerekçesi, pozitif tutar) ve iyimser kilit için `version` alanları. Bu kısıtlar migration SQL dosyalarındadır.
- Para `Decimal(12,2)`, tarihler `timestamptz` (UTC).

## Kimlik, rol ve etkinlik

```mermaid
erDiagram
  Session }o--|| User : "userId"
  Account }o--|| User : "userId"
  UserRole }o--|| User : "userId"
  Event }o--o| Event : "copiedFromId"
  EventSettings |o--|| Event : "eventId"
  EventTheme |o--|| Event : "eventId"
  EventFaq }o--|| Event : "eventId"
  EventMembership }o--|| Event : "eventId"
  EventMembership }o--|| User : "userId"
  EventMembership }o--o| User : "assignedById"
  AuditLog }o--o| User : "actorId"
  AuditLog }o--o| Event : "eventId"
  Notification }o--|| User : "userId"
```

## Başvuru ve kabul

```mermaid
erDiagram
  Event }o--o| Event : "copiedFromId"
  Department }o--|| Faculty : "facultyId"
  ApplicationSettings |o--|| Event : "eventId"
  ApplicationFormField }o--|| Event : "eventId"
  ApplicationAccess }o--|| Event : "eventId"
  Application }o--|| Event : "eventId"
  Application }o--|| Faculty : "facultyId"
  Application }o--o| Department : "departmentId"
  ApplicationAnswer }o--|| Application : "applicationId"
  ApplicationAnswer }o--|| ApplicationFormField : "fieldId"
  StoredFile }o--|| Application : "applicationId"
  ApplicationCriterion }o--|| Event : "eventId"
  ApplicationReview }o--|| Application : "applicationId"
  ApplicationReviewScore }o--|| ApplicationReview : "reviewId"
  ApplicationReviewScore }o--|| ApplicationCriterion : "criterionId"
  Admission |o--|| Application : "applicationId"
  Admission }o--|| Event : "eventId"
  Admission }o--o| User : "userId"
```

## Eğitim, yoklama ve hakediş

```mermaid
erDiagram
  Event }o--o| Event : "copiedFromId"
  Training }o--|| Event : "eventId"
  TrainingInstructor }o--|| Training : "trainingId"
  TrainingInstructor }o--|| User : "userId"
  TrainingMaterial }o--|| Training : "trainingId"
  TrainingQuestion }o--|| Training : "trainingId"
  TrainingAnswer }o--|| TrainingQuestion : "questionId"
  TrainingFeedback }o--|| Training : "trainingId"
  TrainingFeedback }o--|| User : "userId"
  AttendanceSession }o--|| Training : "trainingId"
  Attendance }o--|| AttendanceSession : "sessionId"
  Attendance }o--|| User : "userId"
  AttendanceHistory }o--|| Attendance : "attendanceId"
  InstructorRate }o--|| Event : "eventId"
  InstructorRate }o--|| User : "userId"
  InstructorRate }o--o| Training : "trainingId"
  TrainingDurationApproval }o--|| Training : "trainingId"
  InstructorPayment }o--|| Event : "eventId"
  InstructorPayment }o--|| User : "userId"
  InstructorPayment }o--|| Training : "trainingId"
  InstructorPayment }o--|| TrainingDurationApproval : "approvalId"
```

## Takım, yarışma, oyun ve jüri

```mermaid
erDiagram
  Event }o--o| Event : "copiedFromId"
  CreativeInputField }o--|| Event : "eventId"
  CreativeInput }o--|| CreativeInputField : "fieldId"
  CreativeInput }o--|| User : "userId"
  TeamGeneration }o--|| Event : "eventId"
  Team }o--|| Event : "eventId"
  Team }o--o| TeamGeneration : "generationId"
  TeamMember }o--|| Team : "teamId"
  TeamMember }o--|| Event : "eventId"
  TeamMember }o--|| User : "userId"
  TeamMember }o--o| User : "changedById"
  Competition }o--|| Event : "eventId"
  TeamTask }o--|| Team : "teamId"
  Devlog }o--|| Team : "teamId"
  SupportRequest }o--|| Team : "teamId"
  SupportReply }o--|| SupportRequest : "requestId"
  Game }o--|| Event : "eventId"
  Game |o--|| Team : "teamId"
  Game |o--o| GameVersion : "finalVersionId"
  GameVersion }o--|| Game : "gameId"
  GameScreenshot }o--|| Game : "gameId"
  EvaluationCriterion }o--|| Event : "eventId"
  JuryAssignment }o--|| Event : "eventId"
  JuryAssignment }o--|| User : "juryId"
  JuryAssignment }o--|| Game : "gameId"
  Evaluation |o--|| JuryAssignment : "assignmentId"
  Evaluation }o--|| GameVersion : "gameVersionId"
  EvaluationScore }o--|| Evaluation : "evaluationId"
  EvaluationScore }o--|| EvaluationCriterion : "criterionId"
  Award }o--|| Event : "eventId"
  Award }o--o| Game : "gameId"
  PublicVote }o--|| Event : "eventId"
  PublicVote }o--|| Game : "gameId"
  PublicVote }o--|| User : "userId"
```

## Duyuru, medya ve sertifika

```mermaid
erDiagram
  Event }o--o| Event : "copiedFromId"
  Announcement }o--|| Event : "eventId"
  MediaAlbum }o--|| Event : "eventId"
  MediaItem }o--|| Event : "eventId"
  MediaItem }o--o| MediaAlbum : "albumId"
  MediaTag }o--|| MediaItem : "itemId"
  MediaTag }o--|| User : "userId"
  MediaTeamTag }o--|| MediaItem : "itemId"
  MediaTeamTag }o--|| Team : "teamId"
  MediaLike }o--|| MediaItem : "itemId"
  MediaLike }o--|| User : "userId"
  MediaComment }o--|| MediaItem : "itemId"
  MediaReport }o--|| MediaItem : "itemId"
  MediaReport }o--o| MediaComment : "commentId"
  CertificateTemplate }o--|| Event : "eventId"
  Certificate }o--|| Event : "eventId"
  Certificate }o--|| CertificateTemplate : "templateId"
  Certificate }o--|| User : "userId"
  Certificate }o--o| User : "issuedById"
  Certificate }o--o| User : "revokedById"
```

## Sponsor, bütçe ve kaynaklar

```mermaid
erDiagram
  Event }o--o| Event : "copiedFromId"
  Team }o--|| Event : "eventId"
  Sponsor }o--|| Event : "eventId"
  BudgetCategory }o--|| Event : "eventId"
  BudgetTransaction }o--|| Event : "eventId"
  BudgetTransaction }o--|| BudgetCategory : "categoryId"
  BudgetTransaction }o--o| Sponsor : "sponsorId"
  EquipmentAllocation }o--|| Equipment : "equipmentId"
  EquipmentAllocation }o--|| Event : "eventId"
  EquipmentAllocation }o--o| Team : "teamId"
  WorkspaceAllocation }o--|| Event : "eventId"
  WorkspaceAllocation |o--|| Team : "teamId"
  CateringPlan }o--|| Event : "eventId"
  OrganizationTask }o--|| Event : "eventId"
```

## Dosya ve saklama alanları (23 Aralık 2026)

- `TrainingMaterial`: `url` boş olabilir; dosya yüklenmişse `storageKey` (tekil), `originalName`, `mimeType`, `size` doludur. Veritabanı kısıtı ikisinden tam olarak birini zorunlu tutar.
- `Application.anonymizedAt`: saklama süresi dolunca kişisel verilerin silindiği an.
- `User.image`, `EventTheme.logoUrl/coverImageUrl/mascotImageUrl`: https bağlantısı veya `/media/uploads/<uuid>.webp`.

## Ödev tamamlama alanları (26 Aralık 2026)

- `Event.resultsScheduled`: sonuçlar `resultsAt` gelince işçi tarafından yayınlanır.
- `EventSettings.mediaQuotaMb` ve `MediaItem.sizeBytes`: etkinlik medya kotası ve içerik boyutu.
- `EventTheme.homeSections`: ana sayfa bölümlerinin sırası ve görünürlüğü.
- `Game.genre`, `TeamMember.gameRole`: oyun türü ve üyenin oyundaki görevi.
- `PaymentStatus`: `PENDING` → `APPROVED` → `PAID` (veya gerekçeyle `CANCELLED`).
