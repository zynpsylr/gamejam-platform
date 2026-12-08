import type { CSSProperties, ReactNode } from "react";
import { buildEventThemeVars, type EventThemeValues } from "@/modules/events/theme";
import { cn } from "@/utils/cn";

/**
 * Etkinlik teması kapsayıcısı: etkinliğin renk ve font değişkenlerini yalnızca bu alt ağaca uygular.
 * Uygulamanın genel tokenları ve diğer etkinliklerin görünümü değişmez (docs/DESIGN_SYSTEM.md §10).
 */
export function EventThemeScope({
  theme,
  as: Tag = "div",
  className,
  children,
  ...rest
}: {
  theme: EventThemeValues | null | undefined;
  as?: "div" | "section" | "article" | "li";
  className?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
}) {
  return (
    <Tag {...rest} className={cn("event-theme", className)} style={buildEventThemeVars(theme) as CSSProperties}>
      {children}
    </Tag>
  );
}
