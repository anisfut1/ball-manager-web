// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const api = vi.hoisted(() => ({ update: vi.fn(), set: vi.fn(), end: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/reglages", { refresh: api.refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { clubs: { update: api.update }, reminderPause: { set: api.set, end: api.end } } }));

import { ClubBoard } from "./ClubBoard";

const CLUB = { name: "Club Démo", shortName: "Démo", timezone: "Europe/Paris", logoUrl: null, accentColor: null };
const ACTIVE = { from: "2026-12-25", resumeOn: "2027-01-04", active: true };
const show = (over: Partial<Parameters<typeof ClubBoard>[0]> = {}) => render(<ClubBoard clubId="c1" clubSlug="demo" club={CLUB} pause={{ value: null }} today="2026-12-25" roles="1 administrateur" access="3 personnes sur 4 ont leur espace" open={null} {...over} />);
const row = (name: RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("Réglages, Club", () => {
  it("la page se lit : valeurs, personnes, page publique", () => {
    show();
    expect(screen.getByText("Démo, heure de Paris")).toBeTruthy();
    expect(row(/^Pause des rappels/).textContent).toContain("En marche");
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Rôles1 administrateur", "/c/demo/joueurs"],
      ["Accès3 personnes sur 4 ont leur espace", "/c/demo/joueurs/acces"],
      ["Page publique du clubCe que voient les visiteurs(nouvel onglet)", "/public/demo/matchs"],
    ]);
  });

  it("nom : seul le changement part ; rouvert aussitôt, la nouvelle valeur est là", async () => {
    api.update.mockResolvedValue({});
    show();
    click(/^Nom et fuseau horaire/);
    fill(/^Nom du club/, " ");
    click("Enregistrer");
    expect(await screen.findByText("Le nom du club est requis.")).toBeTruthy();
    fill(/^Nom du club/, "Club Démo");
    fill(/^Nom court/, "CD");
    click("Enregistrer");
    expect(await screen.findByText("Nom et fuseau horaire enregistrés")).toBeTruthy();
    expect(api.update).toHaveBeenCalledExactlyOnceWith("c1", { shortName: "CD" });
    expect(api.refresh).toHaveBeenCalled();
    click(/^Nom et fuseau horaire/);
    expect(screen.getByLabelText<HTMLInputElement>(/^Nom court/).value).toBe("CD");
  });

  it("fuseau : choisi dans une liste, celui du club y est toujours", () => {
    show({ club: { ...CLUB, timezone: "America/Martinique" } });
    expect(screen.getByText("Démo, heure de Martinique")).toBeTruthy();
    click(/^Nom et fuseau horaire/);
    expect(screen.getByLabelText<HTMLSelectElement>(/^Fuseau horaire/).value).toBe("America/Martinique");
  });

  it("mettre en pause : dates vérifiées, puis la ligne annonce la reprise", async () => {
    api.set.mockResolvedValue(ACTIVE);
    show({ open: "pause" });
    expect(screen.getByText(/Les convocations et les matchs déplacés ou annulés partent toujours/)).toBeTruthy();
    click("Mettre en pause");
    expect(await screen.findByText(/Choisissez le début/)).toBeTruthy();
    fill(/^Reprise le/, "2026-12-25");
    click("Mettre en pause");
    expect(await screen.findByText(/après le début/)).toBeTruthy();
    expect(screen.getByLabelText(/^Reprise le/).getAttribute("aria-invalid")).toBe("true");
    expect(api.set).not.toHaveBeenCalled();
    fill(/^Reprise le/, "2027-01-04");
    click("Mettre en pause");
    await waitFor(() => expect(row(/^Pause des rappels/).textContent).toContain("En pause, reprise le lundi 4 janvier"));
    expect(api.set).toHaveBeenCalledWith("c1", { from: "2026-12-25", resumeOn: "2027-01-04" });
  });

  it("reprendre, ou annuler une pause prévue ; un échec garde la pause", async () => {
    api.end.mockRejectedValueOnce(new ApiError(500, "X", "Service en panne.")).mockResolvedValue(undefined);
    show({ pause: { value: ACTIVE } });
    click(/^Pause des rappels/);
    click("Reprendre maintenant");
    await screen.findByRole("alertdialog", { name: "Reprendre les rappels maintenant ?" });
    expect(api.end).not.toHaveBeenCalled();
    click("Reprendre les rappels");
    expect(await screen.findByText("Service en panne.")).toBeTruthy();
    click("Reprendre maintenant");
    fireEvent.click(await screen.findByRole("button", { name: "Reprendre les rappels" }));
    expect(await screen.findByText("Les rappels ont repris")).toBeTruthy();
    expect(row(/^Pause des rappels/).textContent).toContain("En marche");
    cleanup();
    show({ pause: { value: { ...ACTIVE, from: "2026-12-28", active: false } } });
    expect(row(/^Pause des rappels/).textContent).toContain("Prévue du 28 décembre au 3 janvier, reprise le lundi 4 janvier");
    click(/^Pause des rappels/);
    click("Annuler la pause");
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler la pause" }));
    expect(await screen.findByText("Pause annulée")).toBeTruthy();
  });

  it("pause illisible : le dit, le reste fonctionne", () => {
    show({ pause: null, roles: null, access: null });
    expect(screen.getByText("Pause des rappels indisponible")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
    expect(row(/^Logo et couleur/)).toBeTruthy();
  });
});
