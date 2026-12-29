// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchDetailsDto, MatchDocumentDto } from "@/lib/api/matches";

const { documents } = vi.hoisted(() => ({ documents: vi.fn() }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { matches: { documents } } }));

import { EmarquePanel } from "./Panels";

const match = {
  id: "m1",
  emarque: { status: "received", source: "MANUAL", lastRetrievedAt: "2026-12-20T10:00:00.000Z", qualityWarningCount: null, parserVersion: null, discoveredAt: null, importedAt: null, qualityWarnings: [], lastError: null },
} as unknown as MatchDetailsDto;
const doc = (downloadUrl: string | null): MatchDocumentDto => ({ id: "d1", type: "match_sheet", filename: "feuille.pdf", mimeType: "application/pdf", status: "downloaded", discoveredAt: "", downloadedAt: "", downloadUrl, purged: false });

const clicked: string[] = [];
beforeEach(() => {
  documents.mockReset();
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
    documents.mockResolvedValue([doc("https://stockage.example/frais")]);
    render(<EmarquePanel match={match} documents={[doc("https://stockage.example/perime")]} mode="club" isAdmin clubId="club-1" />);
    expect(screen.getAllByText("Feuille reçue").length).toBeGreaterThan(0);
    expect(screen.getByText("Déposée par le club")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Télécharger feuille.pdf" }));
    await vi.waitFor(() => expect(clicked).toEqual(["https://stockage.example/frais"]));
    expect(documents).toHaveBeenCalledWith("club-1", "m1");
  });

  it("fichier devenu indisponible : le dit", async () => {
    documents.mockResolvedValue([]);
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
});
