import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const loadResultGroups = vi.hoisted(() => vi.fn());
const listPublicClubs = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/publicPages", () => ({ loadResultGroups }));
vi.mock("@/lib/api/publicTables", () => ({ listPublicClubs }));

import { searchRobots } from "@/features/share/share-metadata";
import robots from "./robots";
import sitemap from "./sitemap";

const BASE = "https://www.ball-manager.fr";
const group = (key: string, date: string | null) => ({ key, results: date ? [{ matchDatetime: date }] : [] });
beforeEach(() => vi.clearAllMocks());

describe("ce que Google peut lire", () => {
  it("robots.txt : espaces privés fermés, plan du site annoncé", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/", disallow: ["/c/", "/platform/"] }, sitemap: `${BASE}/sitemap.xml` });
  });

  it("plan du site : résultats, matchs et équipes ; jamais une fiche de personne ou de match", async () => {
    listPublicClubs.mockResolvedValue([{ slug: "demo" }]);
    loadResultGroups.mockResolvedValue([group("u13-f", "2026-12-19T13:00:00Z"), group("u9", null)]);
    const pages = await sitemap();
    expect(pages.map((p) => p.url)).toEqual([`${BASE}/`, `${BASE}/support`, `${BASE}/public/demo/resultats`, `${BASE}/public/demo/matchs`, `${BASE}/public/demo/resultats?equipe=u13-f`, `${BASE}/public/demo/resultats?equipe=u9`]);
    expect(pages[2]!.lastModified).toBe("2026-12-19T13:00:00Z");
  });

  it("club de démonstration : ni dans le plan du site, ni dans Google, même s'il est montré dans l'app", async () => {
    listPublicClubs.mockResolvedValue([{ slug: "club-demo" }, { slug: "a" }]);
    loadResultGroups.mockResolvedValue([]);
    expect((await sitemap()).some((p) => p.url.includes("club-demo"))).toBe(false);
    expect(searchRobots("club-demo")).toEqual({ index: false, follow: false });
    expect(searchRobots("a")).toEqual({ index: true, follow: true });
  });

  it("un club en panne ne prive pas les autres du plan du site", async () => {
    listPublicClubs.mockResolvedValue([{ slug: "a" }, { slug: "b" }]);
    loadResultGroups.mockRejectedValueOnce(new Error("panne")).mockResolvedValueOnce([group("u11", null)]);
    expect((await sitemap()).map((p) => p.url.replace(BASE, ""))).toEqual(["/", "/support", "/public/a/resultats", "/public/a/matchs", "/public/b/resultats", "/public/b/matchs", "/public/b/resultats?equipe=u11"]);
  });

  it("pages d'un club : cachées par défaut, seuls Résultats et Matchs lèvent l'interdiction", () => {
    const root = join(process.cwd(), "src/app/public/[clubSlug]");
    expect(readFileSync(join(root, "layout.tsx"), "utf8")).toContain("robots: { index: false, follow: false }");
    const indexed = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx") && /searchRobots\(/.test(readFileSync(join(root, f), "utf8")));
    expect(indexed.sort()).toEqual(["matchs/page.tsx", "resultats/page.tsx"]);
  });
});
