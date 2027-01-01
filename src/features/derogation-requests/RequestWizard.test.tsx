// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { availability, context, detail, matchRef } from "./derogations.fixture";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
const api = vi.hoisted(() => ({ availability: vi.fn(), create: vi.fn(), checkSlot: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("./client", () => ({ derogationClient: () => api }));
const { RequestWizard } = await import("./RequestWizard");

const SOURCE = { kind: "club" as const, clubId: "c" };
const show = (initialMatchId: string | null = "m1", over = {}) => render(<RequestWizard source={SOURCE} basePath="/d" context={context(over)} initialMatchId={initialMatchId} />);
const title = (name: string) => screen.getByRole("heading", { level: 1 }).textContent?.includes(name);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const pick = async (name: RegExp) => fireEvent.click(await screen.findByRole("radio", { name }));

beforeEach(() => {
  for (const f of [...Object.values(nav), ...Object.values(api)]) f.mockReset();
  api.availability.mockResolvedValue(availability());
  window.history.replaceState(null, "", "/d/nouvelle");
});
afterEach(cleanup);

it("trois étapes : le match, le créneau, l'envoi ; ce qui part est ce qui est choisi", async () => {
  api.create.mockResolvedValue(detail({ id: "neuve" }));
  show(null);
  expect(title("Quel match ?")).toBe(true);
  expect(screen.getByRole("link", { name: /Union du Lac.*Déjà demandé/i }).getAttribute("href")).toBe("/d/r9");
  click(/Moulin/i);
  expect(title("Quel créneau ?")).toBe(true);
  expect((screen.getByRole("button", { name: "Continuer" }) as HTMLButtonElement).disabled).toBe(true);
  await pick(/^11:00/);
  click("Continuer");
  expect(title("Tout est bon ?")).toBe(true);
  fireEvent.change(screen.getByRole("textbox", { name: /Message au coordinateur/ }), { target: { value: " Accord trouvé " } });
  click("Envoyer la demande");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/d/neuve?sent=1"));
  expect(api.create).toHaveBeenCalledTimes(1);
  expect(api.create).toHaveBeenCalledWith({ matchId: "m1", requestedStartAt: "2099-01-18T10:00:00.000Z", requestedVenueId: "v1", comment: "Accord trouvé", requesterDisplayName: null });
});

it("match déjà choisi : on commence au créneau, « Quel match ? » permet d'en changer", async () => {
  show();
  expect(title("Quel créneau ?")).toBe(true);
  click("Quel match ?");
  expect(title("Quel match ?")).toBe(true);
});

it("créneau pris entre-temps : dit, on revient aux créneaux, relus ; en choisir un autre ne saute pas à l'envoi", async () => {
  api.create.mockRejectedValue(new ApiError(409, "DEROGATION_SLOT_CONFLICT", "Ce créneau vient d'être pris."));
  show();
  await pick(/^11:00/);
  click("Continuer");
  const before = api.availability.mock.calls.length;
  click("Envoyer la demande");
  expect(await screen.findByText("Ce créneau vient d'être pris.")).toBeTruthy();
  expect(title("Tout est bon ?")).toBe(false);
  expect(api.availability.mock.calls.length).toBeGreaterThan(before);
  await pick(/^12:00/);
  expect(title("Tout est bon ?")).toBe(false);
});

it("s'ouvre sur le jour du match quand il est proposé", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2099-01-05T09:00:00Z") });
  show();
  await screen.findByRole("radio", { name: /^11:00/ });
  vi.useRealTimers();
  expect(api.availability).toHaveBeenCalledWith("m1", "2099-01-17");
});

it("autre heure : vérifiée par l'API, la raison d'un refus est donnée", async () => {
  api.checkSlot.mockResolvedValueOnce({ ok: false, message: "Le gymnase est pris." }).mockResolvedValueOnce({ ok: true, startAt: "2099-01-18T12:15:00.000Z", endAt: "2099-01-18T14:15:00.000Z", warnings: [] });
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Choisir une autre heure" }));
  fireEvent.change(screen.getByLabelText("Heure de début"), { target: { value: "13:15" } });
  click("Vérifier ce créneau");
  expect(await screen.findByText("Le gymnase est pris.")).toBeTruthy();
  click("Vérifier ce créneau");
  expect(await screen.findByText("Créneau disponible : 13:15 à 15:15, Gymnase Municipal")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Continuer" }) as HTMLButtonElement).disabled).toBe(false);
});

it("jour changé pendant la vérification : la réponse en retard ne choisit rien", async () => {
  let answer: (value: unknown) => void = () => undefined;
  api.checkSlot.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Choisir une autre heure" }));
  fireEvent.change(screen.getByLabelText("Heure de début"), { target: { value: "14:15" } });
  click("Vérifier ce créneau");
  fireEvent.click(within(screen.getByRole("list", { name: "Week-ends à venir" })).getAllByRole("button")[2]!);
  await act(async () => answer({ ok: true, startAt: "2099-01-18T13:15:00.000Z", endAt: "2099-01-18T15:15:00.000Z", warnings: [] }));
  expect((screen.getByRole("button", { name: "Continuer" }) as HTMLButtonElement).disabled).toBe(true);
});

it("autre heure choisie dans la liste pendant la vérification : elle est gardée", async () => {
  let answer: (value: unknown) => void = () => undefined;
  api.checkSlot.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Choisir une autre heure" }));
  fireEvent.change(screen.getByLabelText("Heure de début"), { target: { value: "14:15" } });
  click("Vérifier ce créneau");
  await pick(/^11:00/);
  await act(async () => answer({ ok: true, startAt: "2099-01-18T13:15:00.000Z", endAt: "2099-01-18T15:15:00.000Z", warnings: [] }));
  expect((screen.getByRole("radio", { name: /^11:00/ }) as HTMLInputElement).checked).toBe(true);
});

it("« Autre date » : plus aucune heure tant que le jour n'est pas choisi ; le jour saisi reste écrit", async () => {
  show();
  await screen.findByRole("radio", { name: /^11:00/ });
  click("Autre date");
  expect(screen.queryByRole("radio")).toBeNull();
  fireEvent.change(screen.getByLabelText("Autre date"), { target: { value: "2099-01-21" } });
  await waitFor(() => expect(api.availability).toHaveBeenLastCalledWith("m1", "2099-01-21"));
  expect((screen.getByLabelText("Autre date") as HTMLInputElement).value).toBe("2099-01-21");
  expect(screen.getByRole("heading", { level: 2, name: "Mercredi 21 janvier" })).toBeTruthy();
});

it("après l'envoi, les étapes sont dépilées : le retour ne rouvre pas le formulaire", async () => {
  api.create.mockResolvedValue(detail({ id: "neuve" }));
  const go = vi.spyOn(window.history, "go");
  show();
  await pick(/^11:00/);
  click("Continuer");
  click("Envoyer la demande");
  await waitFor(() => expect(nav.replace).toHaveBeenCalled());
  expect(go).toHaveBeenCalledWith(-1);
  go.mockRestore();
});

it("retour du navigateur : l'étape d'avant, le créneau gardé", async () => {
  show();
  await pick(/^11:00/);
  click("Continuer");
  expect(title("Tout est bon ?")).toBe(true);
  window.history.back();
  await waitFor(() => expect(title("Tout est bon ?")).toBe(false));
  expect((screen.getByRole("radio", { name: /^11:00/ }) as HTMLInputElement).checked).toBe(true);
});

it("échec de l'envoi : dit à côté du bouton, rien n'est perdu", async () => {
  api.create.mockRejectedValue(new Error("réseau"));
  show();
  await pick(/^11:00/);
  click("Continuer");
  click("Envoyer la demande");
  expect(within(screen.getByRole("region", { name: "Envoi" })).getByText(await screen.findByText(/Impossible d'envoyer la demande/).then((n) => n.textContent!))).toBeTruthy();
});

it("demi-heures en un appui ; changer de date enlève le créneau", async () => {
  show();
  await pick(/^11:00/);
  expect(screen.queryByRole("radio", { name: /^11:30/ })).toBeNull();
  click("Voir les demi-heures");
  expect(screen.getByRole("radio", { name: /^11:30/ })).toBeTruthy();
  fireEvent.click(within(screen.getByRole("list", { name: "Week-ends à venir" })).getAllByRole("button")[1]!);
  expect((screen.getByRole("button", { name: "Continuer" }) as HTMLButtonElement).disabled).toBe(true);
});

it("sans coordinateur : prévenu, envoi fermé ; match à l'extérieur : à confirmer avec l'autre club", async () => {
  api.availability.mockResolvedValue({ ...availability(), matchType: "AWAY", venues: [], awayCandidateStartTimes: availability().venues[0]!.candidateStartTimes });
  show("m1", { coordinatorsConfigured: false, eligibleMatches: [matchRef({ isHome: false })] });
  expect(screen.getByText(/Aucun coordinateur n'est actuellement configuré/)).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "11:00" }));
  expect((screen.getByRole("button", { name: /^08:00, Trop court/ }) as HTMLButtonElement).disabled).toBe(true);
  click("Continuer");
  expect(screen.getAllByText(/confirmé avec le club adverse/).length).toBeGreaterThan(0);
  expect((screen.getByRole("button", { name: "Envoyer la demande" }) as HTMLButtonElement).disabled).toBe(true);
});

it("quitter avec un créneau choisi : on demande", async () => {
  show();
  await pick(/^11:00/);
  document.body.append(Object.assign(document.createElement("a"), { href: "/public/demo/accueil", textContent: "Ailleurs" }));
  fireEvent.click(screen.getByText("Ailleurs"));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getAllByRole("button", { name: "Continuer la demande" }).at(-1)!);
  expect(nav.push).not.toHaveBeenCalled();
  screen.getByText("Ailleurs").remove();
});

it("aucune équipe à sa charge : expliqué", () => {
  show(null, { canCreate: false });
  expect(screen.getByText("Aucune équipe à ta charge")).toBeTruthy();
});
