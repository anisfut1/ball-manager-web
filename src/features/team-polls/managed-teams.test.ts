import { beforeEach, describe, expect, it, vi } from "vitest";
import * as f from "@/features/public-home/home.fixtures";
import { loadManagedTeams } from "./managed-teams";

const api = vi.hoisted(() => ({ home: vi.fn(), teams: vi.fn() }));
vi.mock("@/lib/api/publicHome", () => ({ getPublicHome: api.home }));
vi.mock("@/lib/api/publicMatches", () => ({ listPublicTeams: api.teams }));

beforeEach(() => {
  api.home.mockReset();
  api.teams.mockReset();
});

describe("équipes gérées par les personnes de l'appareil", () => {
  it("onglet d'un enfant ouvert : les équipes du coach restent, celle de l'enfant n'en fait pas partie", async () => {
    api.home.mockImplementation((_slug: string, token: string) => Promise.resolve(token === "coach" ? f.COACH_HOME : f.homeOf({ teams: [{ id: "t9", name: "U9", relation: "PLAYER" }] })));
    expect(await loadManagedTeams("demo", ["enfant", "coach"])).toEqual([f.U13, f.U15]);
    expect(api.teams).not.toHaveBeenCalled();
  });

  it("admin du club : toutes les équipes actives", async () => {
    api.home.mockResolvedValue(f.homeOf({ roles: { coach: false, coordinator: false, admin: true } }));
    api.teams.mockResolvedValue([{ id: "a", name: "U11", sexe: "M", active: true }, { id: "b", name: "U18", sexe: "F", active: false }]);
    expect(await loadManagedTeams("demo", ["x"])).toEqual([{ id: "a", name: "U11 (M)" }]);
  });

  it("simple joueur : aucune équipe", async () => {
    api.home.mockResolvedValue(f.homeOf());
    expect(await loadManagedTeams("demo", ["x"])).toEqual([]);
  });

  it("panne : jamais prise pour « pas coach » ; un autre lien qui répond suffit", async () => {
    api.home.mockRejectedValue(new Error("réseau"));
    await expect(loadManagedTeams("demo", ["x"])).rejects.toThrow("réseau");
    api.home.mockReset().mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(f.COACH_HOME);
    expect(await loadManagedTeams("demo", ["x", "coach"])).toHaveLength(2);
  });
});
