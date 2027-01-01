// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LicencieDto } from "@/lib/api/licencies";
import type { PublicAccessEntryDto } from "@/lib/api/tables";
import { PersonActions } from "./PersonActions";

const api = vi.hoisted(() => ({ updateProfile: vi.fn(), resetPublicAccess: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/fiche", { refresh: api.refresh }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: api, tables: api } }));

const LINA = { id: "p1", firstName: "Lina", lastName: "Exemple", licenseNumber: null, birthDate: null, active: true, teamId: null, extraTeamIds: [], photoUrl: null, email: "lina@exemple.test", phone: null, publicAdmin: false, publicCoach: false, publicCoordinator: false, coachedTeamIds: [] } as unknown as LicencieDto;
const ACCESS = { licencie: { id: "p1" }, accounts: ["a@exemple.test", "b@exemple.test"], inviteEmail: null, invitedAt: null, legacyLink: true } as unknown as PublicAccessEntryDto;
const show = (over: Partial<Parameters<typeof PersonActions>[0]> = {}) => render(<PersonActions clubId="c" clubSlug="demo" licencie={LINA} mode="admin" teams={[]} access={ACCESS} linksEndOn={null} open={null} {...over} />);
const row = (name: RegExp) => screen.queryByRole("button", { name });

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

it("administrateur : trois lignes ; un membre, seulement ses coordonnées", () => {
  show();
  expect(row(/^Équipes et rôles/)).toBeTruthy();
  expect(row(/^Accès à son espace/)!.textContent).toContain("2 comptes suivent cette fiche");
  cleanup();
  show({ mode: "self", access: undefined });
  expect(screen.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(row(/^Coordonnées/)!);
  expect(screen.queryByLabelText(/^Prénom/)).toBeNull();
});

it("accès : une panne se dit, une personne inactive n'a pas de ligne", () => {
  show({ access: null });
  expect(screen.getByText("Accès à son espace indisponible")).toBeTruthy();
  cleanup();
  show({ access: undefined });
  expect(screen.queryByText(/Accès à son espace/)).toBeNull();
});

it("ouverte par l'adresse ; quitter une saisie demande ; enregistrer n'envoie que le changement", async () => {
  show({ open: "coordonnees" });
  const sheet = () => screen.queryByRole("dialog", { name: "Coordonnées" });
  fireEvent.change(screen.getByLabelText(/Téléphone/), { target: { value: "0600000000" } });
  fireEvent.click(within(sheet()!).getByRole("button", { name: "Annuler" }));
  const question = await screen.findByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
  fireEvent.click(within(question).getAllByRole("button", { name: "Annuler" }).at(-1)!);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(sheet()).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
  await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith("c", "p1", { phone: "0600000000" }));
  expect(await screen.findByText("Coordonnées enregistrées")).toBeTruthy();
  expect(sheet()).toBeNull();
});

it("couper l'ancien lien : Échap ne ferme que la question", async () => {
  show({ open: "acces" });
  fireEvent.click(screen.getByRole("button", { name: "Couper l'ancien lien" }));
  await screen.findByRole("alertdialog");
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(screen.getByRole("dialog", { name: "Accès à son espace" })).toBeTruthy();
  expect(api.resetPublicAccess).not.toHaveBeenCalled();
});
