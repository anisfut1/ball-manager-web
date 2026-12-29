// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { MatchDetailsDto, MatchDocumentDto } from "@/lib/api/matches";

const { documents, deposit, restore, refresh } = vi.hoisted(() => ({ documents: vi.fn(), deposit: vi.fn(), restore: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { matches: { documents }, matchSheets: { deposit, restore } } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { EmarquePanel } from "./Panels";

const match = {
  id: "m1",
  status: "played",
  isHome: true,
  teamName: "U15",
  opponentName: "Visiteurs",
  emarque: { status: "received", source: "MANUAL", lastRetrievedAt: "2026-12-20T10:00:00.000Z", qualityWarningCount: null, parserVersion: null, discoveredAt: null, importedAt: null, qualityWarnings: [], lastError: null },
} as unknown as MatchDetailsDto;
const doc = (downloadUrl: string | null): MatchDocumentDto => ({ id: "d1", type: "match_sheet", filename: "feuille.pdf", mimeType: "application/pdf", status: "downloaded", discoveredAt: "", downloadedAt: "", downloadUrl, purged: false });

const clicked: string[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  clicked.length = 0;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push(this.href);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("US-04 — feuille reçue sur la fiche du match", () => {
  it("CA-13, CA-14 : l'admin voit « Feuille reçue » et télécharge avec un lien signé demandé au clic", async () => {
    documents.mockResolvedValue({ documents: [doc("https://stockage.example/frais")], previousSheets: [] });
    render(<EmarquePanel match={match} documents={[doc("https://stockage.example/perime")]} mode="club" isAdmin clubId="club-1" />);
    expect(screen.getAllByText("Feuille reçue").length).toBeGreaterThan(0);
    expect(screen.getByText("Déposée par le club")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Télécharger feuille.pdf" }));
    await vi.waitFor(() => expect(clicked).toEqual(["https://stockage.example/frais"]));
    expect(documents).toHaveBeenCalledWith("club-1", "m1");
  });

  it("fichier devenu indisponible : le dit", async () => {
    documents.mockResolvedValue({ documents: [], previousSheets: [] });
    render(<EmarquePanel match={match} documents={[doc("https://stockage.example/x")]} mode="club" isAdmin clubId="club-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Télécharger feuille.pdf" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Fichier indisponible");
    expect(clicked).toEqual([]);
  });

  it("CA-20 : un membre non admin n'a aucun téléchargement", () => {
    render(<EmarquePanel match={match} documents={[]} mode="club" isAdmin={false} clubId="club-1" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/Seul un administrateur du club peut la consulter/)).toBeTruthy();
  });

  describe("plusieurs feuilles, une seule active", () => {
    const old = { ...doc("https://stockage.example/ancienne"), id: "d0", filename: "ancienne.pdf", replacedAt: "2026-12-20T10:00:00.000Z", deletedAt: "2027-01-19T10:00:00.000Z" };
    const show = (over: Partial<Parameters<typeof EmarquePanel>[0]> = {}) => render(<EmarquePanel match={match} documents={[doc("https://stockage.example/x")]} previousSheets={[old]} mode="club" isAdmin clubId="club-1" {...over} />);

    it("CA-16, CA-17 : une autre feuille se dépose depuis la fiche, après confirmation", async () => {
      deposit.mockRejectedValueOnce(new ApiError(409, "MATCH_SHEET_ALREADY_RECEIVED", "x")).mockResolvedValueOnce({});
      show();
      expect(screen.getByRole("button", { name: "Déposer une autre feuille" })).toBeTruthy();
      const file = new File(["%PDF"], "bonne.pdf");
      fireEvent.change(screen.getByLabelText("Fichier de la feuille"), { target: { files: [file] } });
      expect((await screen.findByRole("alertdialog")).textContent).toContain("gardée 30 jours");
      expect(deposit).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole("button", { name: "Remplacer la feuille" }));
      await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
      expect(deposit.mock.calls[1]).toEqual(["club-1", "m1", file, { replace: true }]);
    });

    it("une ancienne feuille montre sa date de suppression, se télécharge et se remet en service", async () => {
      documents.mockResolvedValue({ documents: [], previousSheets: [old] });
      show();
      expect(screen.getByRole("listitem", { name: "ancienne.pdf" }).textContent).toContain("Remplacée le 20 décembre, supprimée le 19 janvier");
      fireEvent.click(screen.getByRole("button", { name: "Télécharger ancienne.pdf" }));
      await vi.waitFor(() => expect(clicked).toEqual(["https://stockage.example/ancienne"]));
      fireEvent.click(screen.getByRole("button", { name: "Reprendre cette feuille : ancienne.pdf" }));
      await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
      expect(restore).toHaveBeenCalledWith("club-1", "m1", "d0");
    });

    it("affiche le motif quand l'ancienne feuille n'est plus disponible", async () => {
      restore.mockRejectedValue(new ApiError(404, "NOT_FOUND", "Cette feuille n'est plus disponible."));
      show();
      fireEvent.click(screen.getByRole("button", { name: "Reprendre cette feuille : ancienne.pdf" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Cette feuille n'est plus disponible.");
      expect(refresh).not.toHaveBeenCalled();
    });

    it("aucun dépôt possible hors admin, en public, ou pour un match non joué", () => {
      for (const over of [{ isAdmin: false }, { mode: "public" as const }, { match: { ...match, status: "scheduled" as const } }]) {
        show(over);
        expect(screen.queryByRole("button", { name: /Déposer/ })).toBeNull();
        cleanup();
      }
    });
  });
});
