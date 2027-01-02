// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountLinkQueueItemDto } from "@/lib/api/accounts";
import type { LicenceImportStatusDto } from "@/lib/api/licencies";
import type { ClaimRequestDto } from "@/lib/api/tables";
import { DeletePersonButton } from "./DeletePersonButton";
import { AccessRow } from "@/features/access/AccessRow";
import { LicenceImportPanel } from "./LicenceImportPanel";

/** Relevé des blocs de gestion de la page Joueurs (design-plans/28-joueurs.md) : tout reste atteignable. */
const api = vi.hoisted(() => ({ requestFbiImport: vi.fn(), importStatus: vi.fn(), importFile: vi.fn(), remove: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: api.refresh, push: api.push }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api } }));

const STATUS: LicenceImportStatusDto = { fbiConfigured: true, job: null, lastRun: { source: "fbi", at: "2026-12-24T05:12:00Z", total: 124, inserted: 0, updated: 2, reactivated: 0, unchanged: 122, notInExport: 3, notInExportIds: ["a", "b", "c"] } };
const QUEUE = [{ id: "q1", licencieId: "f1", firstName: "Lina", lastName: "Exemple", requesterEmail: "a@b.test", status: "pending", source: "request", isStaff: false, createdAt: "2026-12-09T10:00:00Z", canDecide: true }] as AccountLinkQueueItemDto[];
const CLAIMS = [{ id: "c1", licencie: { id: "f2", firstName: "Noa", lastName: "Exemple" }, requestedEmail: "n@b.test", licencieHasEmail: true, createdAt: "2026-12-09T10:00:00Z" }] as unknown as ClaimRequestDto[];
const show = (status: LicenceImportStatusDto | null = STATUS) => render(<LicenceImportPanel clubId="c" clubSlug="demo" initialStatus={status} />);
const line = () => screen.getByRole("button", { name: /^Licences FBI/ });

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

describe("licences FBI", () => {
  it("la ligne dit où on en est ; elle ouvre la mise à jour, le fichier Excel et son aide", () => {
    show();
    expect(line().textContent).toMatch(/^Licences FBIÀ jour /);
    expect(screen.queryByText(/Excel/)).toBeNull();
    fireEvent.click(line());
    expect(screen.getByRole("dialog", { name: "Licences FBI" }).textContent).toMatch(/124 licences validées, automatique chaque jour/);
    expect(screen.getByText("Ou déposez le fichier Excel de FBI")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Comment obtenir le fichier/ })).toBeTruthy();
    expect(screen.getByText("3 joueurs ne sont plus dans les licences validées")).toBeTruthy();
    expect(screen.getByText(/filtre « Plus dans FBI »/)).toBeTruthy();
  });

  it("une demande FBI refusée se lit dans le panneau, et sur la ligne une fois fermé", async () => {
    api.requestFbiImport.mockRejectedValue(new Error("panne"));
    show();
    fireEvent.click(line());
    fireEvent.click(screen.getByRole("button", { name: "Mettre à jour depuis FBI" }));
    expect((await screen.findAllByText("Demande impossible")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Fermer" }).at(-1)!);
    expect(line().textContent).toBe("Licences FBIDemande impossible");
  });

  it("état illisible : ni « jamais », ni conseil sur des identifiants peut-être déjà là ; on réessaie", async () => {
    api.importStatus.mockResolvedValue(STATUS);
    show(null);
    expect(line().textContent).toBe("Licences FBIIndisponible");
    fireEvent.click(line());
    expect(screen.queryByRole("link", { name: /identifiants FBI/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(line().textContent).toContain("À jour"));
  });

  it("jamais importé, sans identifiants : le dit, avec le lien pour les enregistrer", () => {
    show({ fbiConfigured: false, job: null, lastRun: null } as unknown as LicenceImportStatusDto);
    expect(line().textContent).toContain("Jamais mises à jour depuis FBI");
    fireEvent.click(line());
    expect(screen.getByRole("link", { name: /enregistrez les identifiants FBI/ }).getAttribute("href")).toBe("/c/demo/admin/integrations/fbi");
    expect(screen.queryByRole("button", { name: /^Mettre à jour/ })).toBeNull();
  });
});

describe("demandes, en tête des joueurs", () => {
  const row = (queue: AccountLinkQueueItemDto[] | null, claims: ClaimRequestDto[] | null) => {
    cleanup();
    render(<AccessRow href="/acces" queue={queue} claims={claims} />);
    return screen.getByRole("link").textContent;
  };
  it("le nombre, ce que c'est, ou une panne dite", () => {
    expect(row(QUEUE, CLAIMS)).toBe("2 demandes à traiter1 demande d'accès, 1 rattachement");
    expect(row([], [])).toBe("AccèsQui a son espace, qui reste à inviter");
    expect(row(null, CLAIMS)).toBe("1 demande à traiter1 demande d'accès, une partie indisponible");
  });
});

describe("supprimer depuis la fiche", () => {
  it("après confirmation, puis retour à la liste ; un échec reste sur la fiche", async () => {
    render(<DeletePersonButton clubId="c" licencieId="p1" name="Lina Exemple" backHref="/c/demo/joueurs" />);
    const ask = () => fireEvent.click(screen.getByRole("button", { name: "Supprimer Lina Exemple" }));
    ask();
    expect(api.remove).not.toHaveBeenCalled();
    api.remove.mockRejectedValueOnce(new Error("panne"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer Lina Exemple" }));
    expect(await screen.findByText("Suppression impossible.")).toBeTruthy();
    expect(api.push).not.toHaveBeenCalled();
    ask();
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer Lina Exemple" }));
    await waitFor(() => expect(api.push).toHaveBeenCalledWith("/c/demo/joueurs"));
    expect(api.remove).toHaveBeenLastCalledWith("c", "p1");
  });
});
