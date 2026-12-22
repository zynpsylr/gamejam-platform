-- Katılımı onaylanmış mevcut katılımcıların kategorisini kabul edilen başvurudan doldurur (veri silinmez).
UPDATE "event_memberships" m
SET "category" = a."category"
FROM "admissions" ad
JOIN "applications" a ON a."id" = ad."applicationId"
WHERE ad."status" = 'CONFIRMED' AND ad."userId" = m."userId" AND ad."eventId" = m."eventId" AND m."role" = 'PARTICIPANT' AND m."category" IS NULL;
