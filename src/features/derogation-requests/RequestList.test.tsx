// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { request } from "./derogations.fixture";

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  const original = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => (original(...args), listeners.forEach((l) => l()));
  const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
  return { useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/d", useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)) };
});
const { RequestSections } = await import("./RequestList");

const LIST = [request("envoyee"), request("arevoir", { status: "NEEDS_CHANGE", lastMessage: { type: "USER", authorDisplayName: "Camille", excerpt: "La salle est prise", createdAt: "" } }), request("encours", { status: "IN_PROGRESS", isCustomWeekday: true }), request("finie", { status: "COMPLETED" })];
const show = (over: Partial<Parameters<typeof RequestSections>[0]> = {}) => render(<RequestSections requests={LIST} manager={false} timezone="Europe/Paris" basePath="/d" canCreate source={{ kind: "club", clubId: "c" }} {...over} />);
const ids = (root: HTMLElement = document.body) => within(root).getAllByRole("link").map((l) => l.getAttribute("href")!.slice(3)).filter((id) => id !== "nouvelle" && id !== "");
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: true, media: query })) as never;
  window.history.replaceState(null, "", "/d");
});
afterEach(cleanup);

it("coach : ce qui attend sa réponse d'abord ; match, dates, lieu, dernier message, « En semaine »", () => {
  show();
  expect(ids(screen.getByRole("region", { name: "On attend ta réponse" }))).toEqual(["arevoir"]);
  expect(ids(screen.getByRole("region", { name: "En cours" }))).toEqual(["envoyee", "encours"]);
  for (const part of ["U13 F contre As du Moulin", "À revoir", "17 janv., 18:00", "18 janv., 11:00", "Gymnase Municipal", "Camille : « La salle est prise »", "En semaine", "2 demandes"]) expect(text().toLowerCase()).toContain(part.toLowerCase());
  expect(screen.getByRole("link", { name: "Nouvelle demande" }).getAttribute("href")).toBe("/d/nouvelle");
  expect(screen.queryByText("Traitée")).toBeNull();
});

it("coordinateur : les nouvelles demandes d'abord, avec qui demande ; sans équipe, pas de « + »", () => {
  show({ manager: true, canCreate: false });
  expect(ids(screen.getByRole("region", { name: "On attend ta réponse" }))).toEqual(["envoyee"]);
  expect(text()).toContain("À traiter");
  expect(text()).toContain("Chez le coach");
  expect(text()).toContain("Alix");
  expect(screen.queryByRole("link", { name: "Nouvelle demande" })).toBeNull();
});

it("archives : dans l'adresse ; supprimer réservé au coordinateur", () => {
  show();
  fireEvent.click(screen.getByRole("radio", { name: "Archives" }));
  expect(window.location.search).toBe("?vue=archives");
  expect(ids()).toEqual(["finie"]);
  expect(screen.queryByRole("button", { name: /Supprimer/ })).toBeNull();
  cleanup();
  show({ manager: true });
  expect(screen.getByRole("button", { name: /^Supprimer la demande U13 F/ })).toBeTruthy();
});

it("filtre par état ; vide à cause du filtre : « Tout afficher »", () => {
  show({ requests: [LIST[0]!] });
  fireEvent.click(screen.getByRole("button", { name: "Filtrer : Tous les états" }));
  fireEvent.click(screen.getByRole("button", { name: "À revoir" }));
  expect(screen.getByText("Aucune demande dans cet état")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tout afficher" }));
  expect(ids()).toEqual(["envoyee"]);
});

it("aucune demande : à quoi ça sert, et comment en faire une", () => {
  show({ requests: [] });
  expect(screen.getByText("Aucune demande de dérogation")).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Nouvelle demande" }).length).toBeGreaterThan(0);
});
