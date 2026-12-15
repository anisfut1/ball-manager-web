import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const redirect = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));

const requireClubContext = vi.fn();
vi.mock("@/lib/tenancy/club-context", () => ({ requireClubContext: (slug: string) => requireClubContext(slug) }));

const get = vi.fn();
const results = vi.fn();
vi.mock("@/lib/api/server", () => ({ api: { polls: { get: (...a: unknown[]) => get(...a), results: (...a: unknown[]) => results(...a) } } }));
vi.mock("@/features/polls/BrowserPanels", () => ({ BrowserDraftActions: () => null, BrowserPollActions: () => null, BrowserRecipients: () => null }));
vi.mock("@/features/polls/PollResults", () => ({ PollResults: () => null }));

const { default: PollDetailPage } = await import("../../app/c/[clubSlug]/sondages/[pollId]/page");

const render = () => PollDetailPage({ params: Promise.resolve({ clubSlug: "demo", pollId: "p1" }), searchParams: Promise.resolve({}) });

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
});
