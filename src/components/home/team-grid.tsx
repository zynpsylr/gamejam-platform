import { ROLE_LABELS } from "@/config/roles";
import type { Role } from "@/generated/prisma/enums";

type Member = { id: string; role: Role; user: { id: string; name: string; image: string | null } };

/** Baş harflerden piksel avatar (fotoğraf yoksa). */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.toLocaleUpperCase("tr-TR")[0])
    .join("");
}

/**
 * Herkese açık ekip listesi: yalnızca gösterilmesine izin verilen (isPublic) organizatör ve eğitmenler.
 * Aynı kişinin birden fazla rolü tek kartta birleştirilir. E-posta vb. kişisel bilgi gösterilmez.
 */
export function TeamGrid({ members }: { members: Member[] }) {
  const people = new Map<string, { name: string; image: string | null; roles: Role[] }>();
  for (const m of members) {
    const person = people.get(m.user.id) ?? { name: m.user.name, image: m.user.image, roles: [] };
    person.roles.push(m.role);
    people.set(m.user.id, person);
  }
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {[...people.entries()].map(([key, person]) => (
        <li key={key} className="group">
          <div className="relative aspect-square border-2 border-secondary bg-surface shadow-pixel">
            {person.image ? (
              // Profil fotoğrafı kullanıcının kendi hesabından gelir; harici adres olabilir.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={person.image} alt="" className="size-full object-cover" />
            ) : (
              <span aria-hidden className="grid size-full place-items-center bg-secondary font-display text-4xl font-semibold text-secondary-foreground">
                {initials(person.name)}
              </span>
            )}
          </div>
          <h3 className="mt-4 font-semibold">{person.name}</h3>
          <p className="text-sm text-muted-foreground">{person.roles.map((role) => ROLE_LABELS[role]).join(", ")}</p>
        </li>
      ))}
    </ul>
  );
}
