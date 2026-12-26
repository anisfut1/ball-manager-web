// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClaimRequestsPanel } from "./ClaimRequestsPanel";
import type { ClaimRequestDto } from "@/lib/api/tables";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { tables: { decideClaimRequest: vi.fn() } } }));

afterEach(cleanup);

const WITHOUT_EMAIL = "Cette fiche n'a pas encore d'adresse e-mail. La valider enregistrera l'adresse du demandeur et lui enverra une invitation à créer son compte.";
const OTHER_EMAIL = "Demande avec une adresse différente de celle de la fiche.";

const request = (id: string, firstName: string, licencieHasEmail: boolean): ClaimRequestDto => ({
  id,
  licencie: { id: `l-${id}`, firstName, lastName: "Martin" },
  requestedEmail: `${firstName.toLowerCase()}@example.test`,
  licencieHasEmail,
  createdAt: "2026-12-10T10:00:00Z",
  expiresAt: "2026-12-17T10:00:00Z",
});

const row = (name: string) => within(screen.getByText(name).closest("li")!);

function openApproval(licencieHasEmail: boolean) {
  render(<ClaimRequestsPanel clubId="club" requests={[request("1", "Lina", licencieHasEmail)]} />);
  fireEvent.click(screen.getByRole("button", { name: "Approuver" }));
  return within(screen.getByRole("alertdialog"));
}

describe("ClaimRequestsPanel — en-tête", () => {
  it.each([
    [1, "1 demande d'accès à vérifier. Rien n'est envoyé avant votre décision."],
    [2, "2 demandes d'accès à vérifier. Rien n'est envoyé avant votre décision."],
  ])("reste neutre (%i)", (count, text) => {
    const requests = [request("1", "Lina", false), request("2", "Hugo", true)].slice(0, count);
    render(<ClaimRequestsPanel clubId="club" requests={requests} />);
    expect(screen.getByText(text)).toBeTruthy();
  });
});

describe("ClaimRequestsPanel — texte de ligne", () => {
  it("chaque ligne explique son propre cas", () => {
    render(<ClaimRequestsPanel clubId="club" requests={[request("1", "Lina", false), request("2", "Hugo", true)]} />);

    expect(row("Lina Martin").getByText(WITHOUT_EMAIL)).toBeTruthy();
    expect(row("Lina Martin").queryByText(OTHER_EMAIL)).toBeNull();
    expect(row("Hugo Martin").getByText(OTHER_EMAIL)).toBeTruthy();
    expect(row("Hugo Martin").queryByText(WITHOUT_EMAIL)).toBeNull();
  });
});

describe("ClaimRequestsPanel — confirmation d'approbation", () => {
  it("fiche sans adresse : l'adresse du demandeur sera enregistrée", () => {
    const dialog = openApproval(false);
    expect(
      dialog.getByText(
        "Cette fiche n'a pas encore d'adresse e-mail. La valider enregistrera lina@example.test et lui enverra une invitation à créer son compte. Approuvez seulement si cette adresse est bien la sienne.",
      ),
    ).toBeTruthy();
    expect(dialog.queryByText(/remplace/)).toBeNull();
  });

  it("fiche avec adresse : l'adresse de la fiche sera remplacée", () => {
    const dialog = openApproval(true);
    expect(
      dialog.getByText("lina@example.test remplace l'adresse de sa fiche, et reçoit une invitation à créer son compte. Approuvez seulement si cette adresse est bien la sienne."),
    ).toBeTruthy();
  });
});
