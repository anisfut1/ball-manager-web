// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountLinkQueueItemDto, AdminAccountLinkDto } from "@/lib/api/accounts";
import type { LicenceImportStatusDto } from "@/lib/api/licencies";
import type { ClaimRequestDto } from "@/lib/api/tables";
import { DeletePersonButton } from "./DeletePersonButton";
import { ManagementCard } from "./ManagementCard";

/** Relevé des blocs de gestion de la page Joueurs (design-plans/28-joueurs.md) : tout reste atteignable dans la carte. */
const api = vi.hoisted(() => ({ requestFbiImport: vi.fn(), importStatus: vi.fn(), importFile: vi.fn(), remove: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh, push: api.push }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const STATUS: LicenceImportStatusDto = { fbiConfigured: true, job: null, lastRun: { source: "fbi", at: "2026-12-24T05:12:00Z", total: 124, inserted: 0, updated: 2, reactivated: 0, unchanged: 122, notInExport: 3, notInExportIds: ["a", "b", "c"] } };
const QUEUE = [{ id: "q1", licencieId: "f1", firstName: "Lina", lastName: "Exemple", requesterEmail: "a@b.test", status: "pending", source: "request", isStaff: false, createdAt: "2026-12-09T10:00:00Z", canDecide: true }] as AccountLinkQueueItemDto[];
const CLAIMS = [{ id: "c1", licencie: { id: "f2", firstName: "Noa", lastName: "Exemple" }, requestedEmail: "n@b.test", licencieHasEmail: true, createdAt: "2026-12-09T10:00:00Z" }] as unknown as ClaimRequestDto[];
const LINKS = [{ id: "l1", licencieId: "f1", firstName: "Lina", lastName: "Exemple", email: "a@b.test", createdAt: "2026-12-09T10:00:00Z" }] as unknown as AdminAccountLinkDto[];
const show = (status: LicenceImportStatusDto | null = STATUS) => render(<ManagementCard clubId="c" clubSlug="demo" queue={QUEUE} claims={CLAIMS} links={LINKS} fbi={{ status }} />);
const line = (name: RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

describe("carte de gestion", () => {
  it("repliée : le nombre de demandes, la date FBI et son bouton, le nombre de comptes", () => {
    show();
    expect(line(/^Demandes à traiter/).textContent).toContain("22 personnes attendent votre réponse");
    expect(line(/^Licenciés FBI/).textContent).toMatch(/124 licences validées · automatique chaque jour/);
    expect(line(/^Mettre à jour depuis FBI/)).toBeTruthy();
    expect(line(/^Comptes rattachés/).textContent).toContain("1 compte suit un joueur");
    expect(screen.queryByText(/Excel/)).toBeNull();
  });

  it("dépliée : valider ou refuser les deux sortes de demandes, retirer ou supprimer un compte", () => {
    show();
    fireEvent.click(line(/^Demandes à traiter/));
    for (const name of ["Valider la demande pour Lina Exemple", "Refuser la demande pour Lina Exemple", "Approuver"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    fireEvent.click(line(/^Comptes rattachés/));
    for (const name of ["Retirer", "Supprimer le compte"]) expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("FBI déplié : fichier Excel, aide, personnes absentes de l'export", () => {
    show();
    fireEvent.click(line(/^Licenciés FBI/));
    expect(screen.getByText("Ou déposez le fichier Excel de FBI")).toBeTruthy();
    expect(line(/^Comment obtenir le fichier/)).toBeTruthy();
    expect(screen.getByText("3 joueurs ne sont plus dans les licences validées")).toBeTruthy();
    expect(screen.getByText(/filtre « Plus dans FBI »/)).toBeTruthy();
  });

  it("une demande FBI refusée s'ouvre toute seule sur son message ; on peut la replier", async () => {
    api.requestFbiImport.mockRejectedValue(new Error("panne"));
    show();
    fireEvent.click(line(/^Mettre à jour depuis FBI/));
    expect(await screen.findByText("Demande impossible")).toBeTruthy();
    fireEvent.click(line(/^Licenciés FBI/));
    expect(screen.queryByText("Demande impossible")).toBeNull();
  });

  it("jamais importé, sans identifiants : ouvert, avec le lien pour les enregistrer", () => {
    show({ fbiConfigured: false, job: null, lastRun: null } as unknown as LicenceImportStatusDto);
    expect(screen.getByRole("link", { name: /enregistrez les identifiants FBI/ }).getAttribute("href")).toBe("/c/demo/admin/integrations/fbi");
    expect(screen.queryByRole("button", { name: /^Mettre à jour/ })).toBeNull();
  });

  it("coordinateur : ses demandes seulement", () => {
    render(<ManagementCard clubId="c" clubSlug="demo" queue={QUEUE} claims={[]} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});

describe("supprimer depuis la fiche", () => {
  it("après confirmation, puis retour à la liste ; un échec reste sur la fiche", async () => {
    render(<DeletePersonButton clubId="c" licencieId="p1" name="Lina Exemple" backHref="/c/demo/joueurs" />);
    const ask = () => fireEvent.click(screen.getByRole("button", { name: "Supprimer cette personne" }));
    ask();
    expect(api.remove).not.toHaveBeenCalled();
    api.remove.mockRejectedValueOnce(new Error("panne"));
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    expect(await screen.findByText("Suppression impossible.")).toBeTruthy();
    expect(api.push).not.toHaveBeenCalled();
    ask();
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(api.push).toHaveBeenCalledWith("/c/demo/joueurs"));
    expect(api.remove).toHaveBeenLastCalledWith("c", "p1");
  });
});
