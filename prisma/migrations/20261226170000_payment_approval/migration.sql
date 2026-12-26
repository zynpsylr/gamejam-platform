-- Hakediş akışı: ödeme bekliyor → onaylandı → ödendi.
ALTER TYPE "PaymentStatus" ADD VALUE 'APPROVED' BEFORE 'PAID';
