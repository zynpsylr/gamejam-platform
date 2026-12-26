import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { dayKey, monthWeeks, shiftMonth } from "@/utils/calendar";
import { toLocalDateTimeInput } from "@/utils/datetime";
import { cn } from "@/utils/cn";

type CalendarItem = { id: string; title: string; startsAt: Date; endsAt: Date; cancelled: boolean; href: string };
const WEEKDAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const time = (d: Date) => toLocalDateTimeInput(d).slice(11);

/** Aylık eğitim takvimi (sunucuda çizilir, ay değişimi bağlantıyla). Dar ekranda yalnızca eğitim olan günler liste olarak görünür. */
export function TrainingCalendar({ items, month, now, basePath }: { items: CalendarItem[]; month: string; now: Date; basePath: string }) {
  const byDay = new Map<string, CalendarItem[]>();
  for (const item of items) byDay.set(dayKey(item.startsAt), [...(byDay.get(dayKey(item.startsAt)) ?? []), item]);
  const weeks = monthWeeks(month);
  const title = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month + "-01T00:00:00Z"));
  const dayLabel = (key: string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(new Date(key + "T00:00:00Z"));
  const today = dayKey(now);
  const busyDays = weeks.flat().filter((key) => key.startsWith(month) && byDay.has(key));
  const entry = (item: CalendarItem) => (
    <Link key={item.id} href={item.href} className={cn("block border-l-2 border-primary bg-primary/10 px-2 py-1 text-xs hover:underline", item.cancelled && "border-border bg-muted text-muted-foreground line-through")}>
      <span className="tabular-nums">{time(item.startsAt)}–{time(item.endsAt)}</span> {item.title}{item.cancelled ? <span className="sr-only"> (iptal edildi)</span> : null}
    </Link>
  );
  return (
    <section aria-labelledby="takvim" className="mb-8 border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="takvim" className="text-lg font-semibold">{title}</h2>
        <nav aria-label="Ay seçimi" className="flex gap-2">
          <Link href={basePath + "?month=" + shiftMonth(month, -1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft aria-hidden /> Önceki ay</Link>
          <Link href={basePath + "?month=" + shiftMonth(month, 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Sonraki ay <ChevronRight aria-hidden /></Link>
        </nav>
      </div>
      <table className="hidden w-full table-fixed border-collapse text-sm md:table">
        <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col" className="border p-2 text-left text-xs font-medium text-muted-foreground">{d}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((key) => (
                <td key={key} aria-current={key === today ? "date" : undefined} className={cn("h-20 border p-1 align-top", !key.startsWith(month) && "bg-muted/50", key === today && "outline-2 -outline-offset-2 outline-primary")}>
                  <span className={cn("mb-1 block px-1 text-xs tabular-nums", key.startsWith(month) ? "text-foreground" : "text-muted-foreground")}>{Number(key.slice(8))}</span>
                  <div className="grid gap-1">{byDay.get(key)?.map(entry)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-3 md:hidden">
        {busyDays.map((key) => <li key={key}><p className="mb-1 text-sm font-medium">{dayLabel(key)}</p><div className="grid gap-1">{byDay.get(key)!.map(entry)}</div></li>)}
      </ul>
      {!busyDays.length ? <p className="mt-3 text-sm text-muted-foreground">Bu ay eğitim yok.</p> : null}
    </section>
  );
}
