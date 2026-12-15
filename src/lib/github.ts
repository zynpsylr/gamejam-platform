import "server-only";

export type GithubSummary = { login: string; publicRepos: number; followers: number; createdAt: Date; recentRepos: { name: string; language: string | null; stars: number; pushedAt: Date }[] };

/** https://github.com/<kullanıcı> adresinden kullanıcı adını çıkarır; geçersizse null. */
export function githubUsername(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "github.com") return null;
    const name = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(name) ? name : null;
  } catch {
    return null;
  }
}

/**
 * Başvurudaki GitHub profilinin herkese açık özeti (organizatör değerlendirmesine yardımcı bilgi).
 * GitHub API'ye erişilemezse, hız sınırına takılırsa veya profil yoksa null döner; başvuru ve değerlendirme etkilenmez.
 */
export async function fetchGithubSummary(url: string | null, timeoutMs = 3000): Promise<GithubSummary | null> {
  const login = githubUsername(url);
  if (!login) return null;
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "gamejam-platform" };
  try {
    const signal = AbortSignal.timeout(timeoutMs);
    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${login}`, { headers, signal }),
      fetch(`https://api.github.com/users/${login}/repos?sort=pushed&per_page=5&type=owner`, { headers, signal }),
    ]);
    if (!userRes.ok) return null;
    const user = (await userRes.json()) as { login: string; public_repos: number; followers: number; created_at: string };
    const repos = reposRes.ok ? ((await reposRes.json()) as { name: string; language: string | null; stargazers_count: number; pushed_at: string; fork: boolean }[]) : [];
    return {
      login: user.login,
      publicRepos: user.public_repos,
      followers: user.followers,
      createdAt: new Date(user.created_at),
      recentRepos: repos.filter((r) => !r.fork).map((r) => ({ name: r.name, language: r.language, stars: r.stargazers_count, pushedAt: new Date(r.pushed_at) })),
    };
  } catch {
    return null;
  }
}
