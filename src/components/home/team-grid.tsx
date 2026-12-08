import { ROLE_LABELS } from "@/config/roles";
import type { Role } from "@/generated/prisma/enums";
import { Reveal } from "@/components/home/reveal";

type Member = { id: string; role: Role; user: { id: string; name: string; image: string | null } };

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.toLocaleUpperCase("tr-TR")[0])
    .join("");
}

/**
 * "Karakter seçimi" ekranı gibi ekip kartları: yalnızca gösterilmesine izin verilen (isPublic) organizatör ve eğitmenler.
 * Aynı kişinin birden fazla rolü tek kartta birleşir. Üzerine gelince kart yükselir ve seçim imleci belirir.
 * E-posta vb. kişisel bilgi gösterilmez.
 */
export function TeamGrid({ members }: { members: Member[] }) {
  const people = new Map<string, { name: string; image: string | null; roles: Role[] }>();
  for (const m of members) {
    const person = people.get(m.user.id) ?? { name: m.user.name, image: m.user.image, roles: [] };
    person.roles.push(m.role);
    people.set(m.user.id, person);
  }
  return (
    <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
      {[...people.entries()].map(([key, person], index) => (
        <Reveal as="li" key={key} delay={index * 80}>
          <article className="group relative h-full border-2 border-secondary bg-surface p-3 shadow-pixel transition-transform duration-200 hover:-translate-y-1.5 hover:shadow-[6px_6px_0_0_var(--primary)]">
            <span aria-hidden className="absolute -top-3 -left-3 hidden bg-primary px-1.5 font-display text-xs text-primary-foreground group-hover:block">
              ▶ 1P
            </span>
            <div className="character-bg relative aspect-square overflow-hidden border-2 border-secondary">
              {person.image ? (
                // Profil fotoğrafı kullanıcının kendi hesabından gelir; harici adres olabilir.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.image} alt="" className="size-full object-cover" />
              ) : (
                <span aria-hidden className="grid size-full place-items-center font-display text-5xl font-semibold text-stage-foreground [text-shadow:3px_3px_0_var(--secondary)]">
                  {initials(person.name)}
                </span>
              )}
            </div>
            <h3 className="mt-3 font-semibold leading-tight">{person.name}</h3>
            <p className="mt-1 font-display text-sm text-link">{person.roles.map((role) => ROLE_LABELS[role]).join(" · ")}</p>
          </article>
        </Reveal>
      ))}
    </ul>
  );
}
