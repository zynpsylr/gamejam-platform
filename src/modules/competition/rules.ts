/** Tema yalnızca açıklanma anı geldiyse (ve tema girildiyse) görünür. Açıklanma anı yoksa yarışma başlangıcı kullanılır. */
export function themeRevealTime(c: { themeRevealAt: Date | null } | null, event: { competitionStartsAt: Date | null }) {
  return c?.themeRevealAt ?? event.competitionStartsAt ?? null;
}
export function isThemeRevealed(c: { theme: string | null; themeRevealAt: Date | null } | null, event: { competitionStartsAt: Date | null }, now = new Date()) {
  const at = themeRevealTime(c, event);
  return !!c?.theme && !!at && at <= now;
}
