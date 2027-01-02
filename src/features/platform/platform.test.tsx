// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PlatformClubDto, PlatformClubMembersDto } from "@/lib/api/platform";

const api = vi.hoisted(() => ({ createClub: vi.fn(), grantClubAdmin: vi.fn(), revokeClubAdmin: vi.fn(), purgeEmarqueDocuments: vi.fn(), retryFailedEmarqueImports: vi.fn(), deleteOldSeasons: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/platform/clubs", { refresh: api.refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { platform: api } }));
import { ClubAdminsManager } from "./ClubAdminsManager";
import { PlatformBoard } from "./PlatformBoard";

const club = (id: string, name: string, over: Partial<PlatformClubDto> = {}) => ({ id, name, slug: id, status: "active", ffbbClubId: `OCC-${id}`, ffbb: true, fbi: false, emarque: false, ...over }) as PlatformClubDto;
const CLUBS = [club("a", "Étoile du Port", { fbi: true, emarque: true }), club("b", "Cercle du Pont", { ffbb: false, status: "suspended" })];
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const dialog = () => within(screen.getByRole("alertdialog"));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/platform/clubs");
});
afterEach(cleanup);

describe("Clubs", () => {
  it("une ligne par club : ce qui est connecté, le code, l'état ; recherche sans accent", () => {
    render(<PlatformBoard clubs={CLUBS} />);
    expect(screen.getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      [expect.stringContaining("FFBB, FBI et e-Marque, code OCC-aActif"), "/platform/clubs/a"],
      [expect.stringContaining("Rien de connecté, code OCC-bSuspendu"), "/platform/clubs/b"],
    ]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "etoile" } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    click("Tout afficher");
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("ajouter : nom et code demandés ; l'invitation partie, ou pas, est dite", async () => {
    api.createClub.mockResolvedValue({ slug: "union-du-lac", adminInviteError: "L'email n'est pas parti." });
    render(<PlatformBoard clubs={CLUBS} />);
    click("Ajouter un club");
    click("Ajouter le club");
    expect(await screen.findByText("Il manque le nom ou le code FFBB.")).toBeTruthy();
    fill(/^Nom du club/, "Union du Lac");
    fill(/^Code FFBB/, "OCC1");
    fill(/^Email/, "a@exemple.test");
    click("Ajouter le club");
    expect(await screen.findByText("Le club est ajouté, mais l'invitation n'est pas partie")).toBeTruthy();
    expect(screen.getByText("Union du Lac ajouté, sa page : /public/union-du-lac")).toBeTruthy();
    expect(api.createClub).toHaveBeenCalledWith({ name: "Union du Lac", ffbbClubId: "OCC1", timezone: "Europe/Paris", slug: undefined, adminEmail: "a@exemple.test" });
    expect(api.refresh).toHaveBeenCalled();
  });
});

describe("Maintenance", () => {
  const show = () => {
    window.history.replaceState(null, "", "/platform/clubs?vue=maintenance");
    render(<PlatformBoard clubs={CLUBS} />);
  };

  it("supprimer les saisons d'un club : question rouge qui le nomme, puis le résultat", async () => {
    api.deleteOldSeasons.mockResolvedValue({ matchesDeleted: 12, seasonStart: "2026-08-01T00:00:00Z" });
    show();
    fill(/^Club/, "b");
    click("Supprimer les saisons passées");
    expect(await screen.findByRole("alertdialog", { name: "Supprimer les saisons passées de Cercle du Pont (b) ?" })).toBeTruthy();
    expect(api.deleteOldSeasons).not.toHaveBeenCalled();
    fireEvent.click(dialog().getByRole("button", { name: "Supprimer les saisons passées" }));
    expect(await screen.findByText("12 matchs supprimés pour Cercle du Pont, avant le 1 août 2026.")).toBeTruthy();
    expect(api.deleteOldSeasons).toHaveBeenCalledWith("b");
  });

  it("supprimer les fichiers demande ; relire, non ; sans réponse, on n'annonce pas un échec", async () => {
    api.purgeEmarqueDocuments.mockRejectedValue(new Error("délai"));
    api.retryFailedEmarqueImports.mockResolvedValue({ matchesRetried: 2, matchesExamined: 3, matchesSkippedNoFile: 1 });
    show();
    click("Relire");
    expect(await screen.findByText(/^2 feuilles à relire sur 3 en erreur\. 1 fichier déjà supprimé/)).toBeTruthy();
    click("Supprimer les fichiers");
    fireEvent.click((await screen.findAllByRole("button", { name: "Supprimer les fichiers" })).at(-1)!);
    expect(await screen.findByText(/c'est peut-être encore en cours/)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Administrateurs d'un club", () => {
  const member = (id: string, name: string, admin: boolean, over: object = {}) => ({ membershipId: id, userId: id, email: `${id}@exemple.test`, displayName: name, status: "active", licencie: null, roles: admin ? [{ role: "club_admin" }] : [], isMe: false, ...over });
  const data = (...members: object[]) => ({ club: { id: "c", slug: "demo", name: "Club Démo" }, members }) as unknown as PlatformClubMembersDto;

  it("le dernier ne se retire pas ; sinon on demande, puis on le dit", async () => {
    render(<ClubAdminsManager initial={data(member("a", "Alix", true))} />);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Retirer Alix" }).disabled).toBe(true);
    expect(screen.getByText(/Seul administrateur/)).toBeTruthy();
    cleanup();
    api.revokeClubAdmin.mockResolvedValue(data(member("b", "Camille", true)));
    render(<ClubAdminsManager initial={data(member("a", "Alix", true), member("b", "Camille", true, { isMe: true }))} />);
    expect(screen.getByText("(vous)")).toBeTruthy();
    click("Retirer Alix");
    expect(api.revokeClubAdmin).not.toHaveBeenCalled();
    fireEvent.click((await screen.findByRole("alertdialog")).querySelectorAll("button")[1]!);
    await waitFor(() => expect(api.revokeClubAdmin).toHaveBeenCalledWith("c", "a"));
    expect(await screen.findByText("Alix n'est plus administrateur")).toBeTruthy();
  });

  it("nommer par email : adresse vérifiée, refus de l'API dans le panneau", async () => {
    api.grantClubAdmin.mockRejectedValueOnce(new ApiError(409, "X", "Déjà administrateur.")).mockResolvedValue(data(member("a", "Alix", true)));
    render(<ClubAdminsManager initial={data(member("a", "Alix", true))} />);
    click("Nommer un administrateur");
    fill(/^Email/, "alix");
    click("Nommer administrateur");
    expect(await screen.findByText("Écrivez une adresse email complète.")).toBeTruthy();
    fill(/^Email/, "lou@exemple.test");
    click("Nommer administrateur");
    expect(await screen.findByText("Déjà administrateur.")).toBeTruthy();
    click("Nommer administrateur");
    expect(await screen.findByText("lou@exemple.test est nommé·e administrateur")).toBeTruthy();
  });

  it("un compte déjà dans le club : on demande avant de tout lui ouvrir", async () => {
    api.grantClubAdmin.mockResolvedValue(data(member("a", "Alix", true), member("l", "Lou", true)));
    render(<ClubAdminsManager initial={data(member("a", "Alix", true), member("l", "Lou", false))} />);
    click("Nommer Lou administrateur");
    expect(api.grantClubAdmin).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Nommer administrateur" }));
    await waitFor(() => expect(api.grantClubAdmin).toHaveBeenCalledWith("c", "l@exemple.test"));
  });
});
