import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

/** GET form ile sunucu tarafı arama/filtre (JavaScript olmadan da çalışır). */
export function ListFilters({
  q,
  status,
  statusOptions,
  placeholder,
}: {
  q?: string;
  status?: string;
  statusOptions: { value: string; label: string }[];
  placeholder: string;
}) {
  return (
    <form method="get" role="search" className="mb-4 flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <label htmlFor="q" className="sr-only">
          Ara
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder={placeholder} className="pl-9" />
      </div>
      <div className="sm:w-48">
        <label htmlFor="status" className="sr-only">
          Durum
        </label>
        <Select id="status" name="status" defaultValue={status ?? ""}>
          <option value="">Tüm durumlar</option>
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" variant="secondary">
        Filtrele
      </Button>
    </form>
  );
}
