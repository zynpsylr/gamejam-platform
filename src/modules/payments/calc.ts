/**
 * Hakediş hesabı (saf fonksiyonlar; birim testlidir). Para Decimal ile hesaplanır; kayan nokta kullanılmaz.
 */
import { Prisma } from "@/generated/prisma/client";

/** Tutar = dakika / 60 × saatlik ücret, kuruşa yuvarlanır (yarım yukarı). */
export function paymentAmount(minutes: number, hourlyRate: Prisma.Decimal | string | number): Prisma.Decimal {
  return new Prisma.Decimal(hourlyRate).mul(minutes).div(60).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

type RateRow = { trainingId: string | null; hourlyRate: Prisma.Decimal; createdAt: Date };

/**
 * Onay anında geçerli ücret: eğitime özel en güncel tarife, yoksa kişinin etkinlikteki en güncel genel tarifesi.
 * Onaydan sonra eklenen tarifeler (createdAt > at) dikkate alınmaz.
 */
export function effectiveRate(rates: RateRow[], trainingId: string, at: Date): Prisma.Decimal | null {
  const valid = rates.filter((r) => r.createdAt <= at).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return (valid.find((r) => r.trainingId === trainingId) ?? valid.find((r) => r.trainingId === null))?.hourlyRate ?? null;
}
