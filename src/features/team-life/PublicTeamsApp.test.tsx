// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicTeamsApp } from "./PublicTeamsApp";

const api = vi.hoisted(() => ({ home: vi.fn(), teams: vi.fn(), replace: vi.fn(), admin: { value: false } }));
const router = vi.hoisted(() => ({ replace: (to: string) => api.replace(to) }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: api.home }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicTeams: api.teams }));
vi.mock("@/lib/publicToken", () => ({ getDeviceTokens: () => [] }));
vi.mock("@/features/licensed-access/LicensedAccessGate", () => ({ LicensedAccessGate: () => null }));
vi.mock("@/features/public/PublicIdentityProvider", () => ({ usePublicIdentity: () => ({ identity: { token: "as:l1", isClubAdmin: api.admin.value } }) }));

const club = (id: string, name: string, over: object = {}) => ({ id, name, sexe: null, active: true, ...over });
const show = () => render(<PublicTeamsApp clubSlug="demo" clubName="Club Démo" />);
const names = () => screen.getAllByRole("link").map((l) => l.textContent);

beforeEach(() => {
  api.replace.mockReset();
  api.admin.value = false;
  api.home.mockReset().mockResolvedValue({ licencie: { firstName: "Alix" }, teams: [{ id: "t13", name: "U13 (F)", relation: "COACH" }] });
  api.teams.mockReset().mockResolvedValue([club("t18", "U18", { sexe: "M" }), club("t13", "U13", { sexe: "F" }), club("t9", "U9"), club("old", "U7", { active: false })]);
});
afterEach(cleanup);

describe("onglet Équipe", () => {
  it("une seule équipe : sa page directement, sans lire la liste du club", async () => {
    show();
    await waitFor(() => expect(api.replace).toHaveBeenCalledWith("/public/demo/equipes/t13"));
    expect(api.teams).not.toHaveBeenCalled();
  });

  it("admin : la sienne, puis les autres équipes actives, triées", async () => {
    api.admin.value = true;
    show();
    expect(await screen.findByRole("heading", { name: "Toutes les équipes" })).toBeTruthy();
    expect(names()).toEqual(["U13 (F)Tu coaches cette équipe", "U9", "U18 (M)"]);
    expect(api.replace).not.toHaveBeenCalled();
  });

  it("admin, liste du club en panne : comme avant", async () => {
    api.admin.value = true;
    api.teams.mockRejectedValue(new Error("panne"));
    show();
    await waitFor(() => expect(api.replace).toHaveBeenCalledWith("/public/demo/equipes/t13"));
  });
});
