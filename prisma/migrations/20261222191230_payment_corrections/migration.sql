-- DropIndex
DROP INDEX "instructor_payments_approvalId_key";

-- CreateIndex
CREATE INDEX "instructor_payments_approvalId_idx" ON "instructor_payments"("approvalId");

-- Bir süre onayı için en fazla bir geçerli (iptal edilmemiş) hakediş olabilir.
-- İptal edilen hakediş geçmişte kalır; süre yeniden onaylanınca yeni kayıt oluşur.
CREATE UNIQUE INDEX "instructor_payments_active_approval_key" ON "instructor_payments"("approvalId") WHERE "status" <> 'CANCELLED';
