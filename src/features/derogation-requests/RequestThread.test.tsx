// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { DerogationRequestDetailDto } from "@/lib/api/derogationRequests";
import { detail, VENUES } from "./derogations.fixture";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
const api = vi.hoisted(() => ({ action: vi.fn(), get: vi.fn(), message: vi.fn(), propose: vi.fn(), official: vi.fn(), availability: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("./client", () => ({ derogationClient: () => api }));
const { RequestThread } = await import("./RequestThread");

const show = (over: Partial<DerogationRequestDetailDto> = {}, manager = false, justSent = false) => render(<RequestThread source={{ kind: "club", clubId: "c" }} initial={detail(over)} timezone="Europe/Paris" venues={VENUES} manager={manager} justSent={justSent} />);
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const message = (id: string, over: Partial<DerogationRequestDetailDto["messages"][number]> = {}) => ({ id, type: "USER" as const, event: null, body: "Bonjour", authorDisplayName: "Camille", authorRoleLabel: "Coordinateur", isMine: false, createdAt: "2027-01-04T10:00:00.000Z", ...over });

beforeEach(() => {
  for (const f of [...Object.values(nav), ...Object.values(api)]) f.mockReset();
});
afterEach(cleanup);

it("le match, l'ancienne et la nouvelle date, la salle, qui demande et quand, les créneaux d'avant", () => {
  const old = { id: "p", requestedStartAt: "2099-01-24T10:00:00.000Z", requestedEndAt: "", venue: VENUES[1]!, isCustomWeekday: false, proposedByDisplayName: "Alix", createdAt: "" };
  show({ proposals: [old, { ...old, id: "q" }] });
  for (const part of ["U13 F contre", "Envoyée", "Aujourd'hui", "Samedi 17 janvier18:00", "Demandé", "Dimanche 18 janvier11:00", "18:00Gymnase Municipal", "Fin prévue à 13:00. Demandée par Alix le 4 janvier", "Le créneau proposé avant", "Halle des Sports, par Alix"]) expect(text()).toContain(part);
});

it("à revoir : « Proposer un autre créneau » est l'action principale ; sinon elle reste, en gris", () => {
  show({ status: "NEEDS_CHANGE" });
  expect(text()).toContain("À revoir");
  expect(button("Proposer un autre créneau").className).toContain("bg-foreground");
  cleanup();
  show();
  expect(button("Proposer un autre créneau").className).not.toContain("bg-foreground");
});

it("conversation : auteur, rôle, événements ; envoyer vide le champ, un échec le garde", async () => {
  show({ messages: [message("a"), message("b", { isMine: true, body: "Merci" }), message("c", { type: "SYSTEM", body: "Demande prise en charge" })] });
  expect(text()).toContain("Camille, coordinateur, ");
  expect(text()).toContain("Demande prise en charge");
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  api.message.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(detail({ messages: [message("d", { body: "Dimanche alors" })] }));
  fireEvent.change(field, { target: { value: "Dimanche alors" } });
  fireEvent.click(button("Envoyer le message"));
  expect(await screen.findByText("Message non envoyé. À réessayer.")).toBeTruthy();
  expect(field.value).toBe("Dimanche alors");
  fireEvent.click(button("Envoyer le message"));
  await waitFor(() => expect(field.value).toBe(""));
});

it("annuler la demande : confirmé, l'abandon ne dit pas « Annuler »", async () => {
  api.action.mockResolvedValue(detail({ status: "CANCELLED", permissions: { canMessage: false, canPropose: false, actions: [], canSubmitOfficial: false } }));
  show();
  fireEvent.click(button("Annuler la demande"));
  const box = within(await screen.findByRole("alertdialog"));
  expect(box.queryByRole("button", { name: "Annuler" })).toBeNull();
  fireEvent.click(box.getByRole("button", { name: "Annuler la demande" }));
  expect(await screen.findByText("Annulée")).toBeTruthy();
  expect(api.action).toHaveBeenCalledWith("r1", "CANCEL", null);
  expect(text()).toContain("Conversation close.");
});

it("coordinateur : toutes ses actions et la demande officielle, une seule en noir", () => {
  show({ permissions: { canMessage: true, canPropose: false, actions: ["TAKE_IN_CHARGE", "COMPLETE", "REQUEST_CHANGE"], canSubmitOfficial: true } }, true);
  expect(text()).toContain("À traiter");
  for (const name of ["Je m'en occupe", "Marquer comme traitée", "Ce n'est pas possible", "Faire la demande officielle (FBI)"]) expect(button(name)).toBeTruthy();
  expect(["Je m'en occupe", "Marquer comme traitée", "Ce n'est pas possible"].filter((name) => button(name).className.includes("bg-foreground"))).toEqual(["Je m'en occupe"]);
  expect(screen.queryByRole("button", { name: "Annuler la demande" })).toBeNull();
});

it("admin : peut proposer un créneau, mais « Je m'en occupe » reste la seule action noire", () => {
  show({ permissions: { canMessage: true, canPropose: true, actions: ["TAKE_IN_CHARGE"], canSubmitOfficial: false } }, true);
  expect(button("Proposer un autre créneau").className).not.toContain("bg-foreground");
});

it("marquer comme traitée : définitif, donc confirmé ; un échec se lit", async () => {
  api.action.mockRejectedValue(new Error("réseau"));
  show({ permissions: { canMessage: true, canPropose: false, actions: ["COMPLETE"], canSubmitOfficial: false } }, true);
  fireEvent.click(button("Marquer comme traitée"));
  expect(api.action).not.toHaveBeenCalled();
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Marquer comme traitée" }));
  expect(await screen.findByText(/L'action n'a pas abouti/)).toBeTruthy();
});

it("refus avec message : l'échec s'écrit dans le panneau, le message reste", async () => {
  api.action.mockRejectedValue(new Error("réseau"));
  show({ permissions: { canMessage: true, canPropose: false, actions: ["REQUEST_CHANGE"], canSubmitOfficial: false } }, true);
  fireEvent.click(button("Ce n'est pas possible"));
  const panel = within(screen.getByRole("dialog"));
  fireEvent.change(panel.getByRole("textbox"), { target: { value: "Tournoi ce jour-là" } });
  fireEvent.click(panel.getByRole("button", { name: "Demander un autre créneau" }));
  expect(await panel.findByText(/L'action n'a pas abouti/)).toBeTruthy();
});

it("déjà traitée par quelqu'un d'autre : dit, et la demande est relue", async () => {
  api.action.mockRejectedValue(new ApiError(409, "INVALID_TRANSITION", "Cette demande a déjà changé."));
  api.get.mockResolvedValue(detail({ status: "IN_PROGRESS", permissions: { canMessage: true, canPropose: false, actions: ["COMPLETE"], canSubmitOfficial: false } }));
  show({ permissions: { canMessage: true, canPropose: false, actions: ["TAKE_IN_CHARGE"], canSubmitOfficial: false } }, true);
  fireEvent.click(button("Je m'en occupe"));
  expect(await screen.findByText("Cette demande a déjà changé.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("button", { name: "Je m'en occupe" })).toBeNull());
});

it("message commencé : quitter demande", async () => {
  show();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Dimanche" } });
  document.body.append(Object.assign(document.createElement("a"), { href: "/ailleurs", textContent: "Ailleurs" }));
  fireEvent.click(screen.getByText("Ailleurs"));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Quitter" }));
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/ailleurs"));
  screen.getByText("Ailleurs").remove();
});

it("calendrier officiel changé depuis : l'ancienne date n'est plus « Aujourd'hui »", () => {
  show({ officialSchedule: { currentScheduledAt: "2099-01-25T10:00:00.000Z", changedSinceRequest: true, matchesCurrentProposal: false } });
  expect(text()).toContain("Au départ");
  expect(text()).not.toContain("Aujourd'hui");
});

it("juste envoyée : dit une fois, l'adresse est nettoyée", () => {
  show({}, false, true);
  expect(screen.getByText("Demande envoyée au coordinateur")).toBeTruthy();
  expect(nav.replace).toHaveBeenCalled();
});
