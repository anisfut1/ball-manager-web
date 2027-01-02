import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));
vi.mock("@/features/polls/DraftActions", () => ({ DraftActions: () => null }));
const detail = vi.fn();
vi.mock("@/features/polls/PollDetail", () => ({ PollDetail: (props: unknown) => { detail(props); return null; } }));

const requireClubContext = vi.fn();
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubContext: (slug: string) => requireClubContext(slug) }));

const get = vi.fn();
const results = vi.fn();
vi.mock("@/lib/api/server", () => ({ api: { polls: { get: (...a: unknown[]) => get(...a), results: (...a: unknown[]) => results(...a) } } }));

const { default: PollDetailPage } = await import("../../app/c/[clubSlug]/sondages/[pollId]/page");

const render = (query: Record<string, string> = {}) => PollDetailPage({ params: Promise.resolve({ clubSlug: "demo", pollId: "p1" }), searchParams: Promise.resolve(query) });

beforeEach(() => {
  redirect.mockClear();
  get.mockReset();
  results.mockReset();
});

describe("accès à /sondages/[pollId] (lien des notifications)", () => {
  it.each([["joueur"], ["parent"], ["coach"]])("un %s est redirigé vers le tableau de bord, sans appel au back", async (role) => {
    requireClubContext.mockResolvedValue({ id: "club-1", roles: [role], timezone: "Europe/Paris" });
    await expect(render()).rejects.toThrow("REDIRECT:/c/demo/dashboard");
    expect(get).not.toHaveBeenCalled();
  });

  it.each([["club_admin"], ["correspondant_club"]])("un %s voit le sondage", async (role) => {
    requireClubContext.mockResolvedValue({ id: "club-1", roles: [role], timezone: "Europe/Paris" });
    get.mockResolvedValue({ id: "p1", scope: "club", status: "draft", open: false, question: "Q ?", details: null, answerType: "text", options: [], audience: { type: "all", categories: [], teamIds: [] }, autoRemind: true, closesAt: "2026-12-20T19:00:00.000Z", sentAt: null });
    await expect(render()).resolves.toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("en-tête : titre, puis la question en secondaire ; sans titre, la question seule", async () => {
    requireClubContext.mockResolvedValue({ id: "club-1", roles: ["club_admin"], timezone: "Europe/Paris" });
    const draft = { id: "p1", scope: "club", status: "draft", open: false, details: null, answerType: "text", options: [], audience: { type: "all", categories: [], teamIds: [] }, autoRemind: true, closesAt: "2026-12-20T19:00:00.000Z", sentAt: null };
    get.mockResolvedValue({ ...draft, title: "Repas de Noël", question: "Quel jour ?" });
    const withTitle = renderToStaticMarkup(await render());
    expect(withTitle).toContain("<h1");
    expect(withTitle).toMatch(/<h1[^>]*>Repas de Noël<\/h1>/);
    expect(withTitle).toContain("Quel jour ?");
    get.mockResolvedValue({ ...draft, title: null, question: "Quel jour ?" });
    const without = renderToStaticMarkup(await render());
    expect(without).toMatch(/<h1[^>]*>Quel jour \?<\/h1>/);
    expect(without.match(/Quel jour \?/g)).toHaveLength(1);
  });

  it("envoyé : ce qui vient de partir est dit ; filtré, le choix garde toutes les catégories ; export pour l'administrateur", async () => {
    requireClubContext.mockResolvedValue({ id: "club-1", roles: ["correspondant_club"], timezone: "Europe/Paris" });
    get.mockResolvedValue({ id: "p1", scope: "club", status: "sent", open: true, title: "Repas", question: "Q ?", audience: { type: "all", categories: [], teamIds: [] }, closesAt: "2026-12-20T19:00:00.000Z", sentAt: "2026-12-10T19:00:00.000Z", closedAt: null });
    const all = { totals: { targeted: 101, reachable: 67 }, byCategory: [{ category: "U11", label: "U11", targeted: 20 }, { category: null, label: "Sans catégorie", targeted: 3 }] };
    const filtered = { totals: { targeted: 20, reachable: 12 }, byCategory: [all.byCategory[0]] };
    results.mockImplementation(async (_club: string, _poll: string, categories?: unknown[]) => (categories ? filtered : all));
    const html = renderToStaticMarkup(await render({ envoye: "1", categories: "U11" }));
    expect(html).toContain("Envoyé à 101 personnes, dont 67 joignables.");
    expect(html).toContain("Tout le club, envoyé le 10 déc., 20:00");
    expect(detail).toHaveBeenLastCalledWith(expect.objectContaining({ canExport: false, results: filtered, categories: [{ category: "U11", label: "U11", count: 20 }, { category: null, label: "Sans catégorie", count: 3 }] }));
  });
});
