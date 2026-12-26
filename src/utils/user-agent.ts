const BROWSERS: [RegExp, string][] = [[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/Firefox\//, "Firefox"], [/Chrome\//, "Chrome"], [/Safari\//, "Safari"]];
const SYSTEMS: [RegExp, string][] = [[/iPhone|iPad/, "iOS"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X/, "macOS"], [/Linux/, "Linux"]];

/** Tarayıcı bilgisini okunur kısa ada çevirir ("Chrome · Windows"). Yalnızca gösterim içindir; güvenlik kararı verilmez. */
export function describeUserAgent(value: string | null): string {
  const find = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(value ?? ""))?.[1];
  return [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(" · ") || "Bilinmeyen cihaz";
}
