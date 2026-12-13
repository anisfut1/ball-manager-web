import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); } }));
vi.mock("@/lib/tenancy/club-context", () => ({ requireAnyClubRoleContext: async () => ({ id: "club-1", timezone: "Europe/Paris", roles: ["club_admin"] }) }));

const pollTeams = vi.fn();
const clubTeams = vi.fn();
const get = vi.fn();
vi.mock("@/lib/api/server", () => ({
  api: {
    polls: { categories: async () => [], teams: (...a: unknown[]) => pollTeams(...a), get: (...a: unknown[]) => get(...a) },
    clubs: { teams: (...a: unknown[]) => clubTeams(...a) },
  },
}));
vi.mock("@/features/polls/AdminPollForm", () => ({ AdminPollForm: () => null }));

const { default: NewPollPage } = await import("../../app/c/[clubSlug]/sondages/nouveau/page");
const { default: EditPollPage } = await import("../../app/c/[clubSlug]/sondages/[pollId]/modifier/page");

type Element = { props?: { children?: unknown } };
/** Cherche, dans l'arbre React renvoyé, les props de `AdminPollForm`. */
function formProps(node: unknown): { teams: unknown } | null {
  if (!node || typeof node !== "object") return null;
  const element = node as { type?: { name?: string }; props?: Record<string, unknown> };
  if (element.type && typeof element.type === "function" && element.type.name === "AdminPollForm") return element.props as { teams: unknown };
  const children = (element.props as Element | undefined)?.props?.children ?? element.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = formProps(child);
    if (found) return found;
  }
  return null;
}

const TEAMS = [{ id: "a", name: "U15 1 (F)", category: "U15", sexe: "F", targeted: 14, reachable: 12 }];
beforeEach(() => {
  pollTeams.mockReset().mockResolvedValue(TEAMS);
  clubTeams.mockReset();
  get.mockReset().mockResolvedValue({ id: "p1", status: "draft" });
});

describe("pages du formulaire de sondage", () => {
  it("création : les équipes viennent de /polls/teams, jamais de la liste générale", async () => {
    const tree = await NewPollPage({ params: Promise.resolve({ clubSlug: "demo" }) });
    expect(pollTeams).toHaveBeenCalledWith("club-1");
    expect(clubTeams).not.toHaveBeenCalled();
    expect(formProps(tree)?.teams).toEqual(TEAMS);
  });

  it("modification d'un brouillon : même source", async () => {
    const tree = await EditPollPage({ params: Promise.resolve({ clubSlug: "demo", pollId: "p1" }) });
    expect(pollTeams).toHaveBeenCalledWith("club-1");
    expect(clubTeams).not.toHaveBeenCalled();
    expect(formProps(tree)?.teams).toEqual(TEAMS);
  });
});
