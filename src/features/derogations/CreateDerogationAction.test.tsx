// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));

import { ApiError, ApiUnreachableError } from "@/lib/api/errors";
import { CreateDerogationAction } from "./CreateDerogationAction";

const submit = vi.fn();
const initial = (dateDerogation: string) => ({ modifierDate: true, dateDerogation, modifierHoraire: true, horaire: "11:00", motif: "Gymnase fermé" });
const view = (date: string) => <CreateDerogationAction clubId="c" matchId="m" title="U13 F contre Agde" openLabel="Demande officielle" initial={initial(date)} submit={submit} />;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
/** Le bouton de la question, dessiné après celui du formulaire. */
const confirm = () => fireEvent.click(screen.getAllByRole("button", { name: "Envoyer à la FFBB" }).at(-1)!);

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

it("s'ouvre toujours avec le créneau connu à cet instant, jamais l'ancien", async () => {
  submit.mockResolvedValue({ outcome: "success", message: null });
  const { rerender } = render(view("2027-01-17"));
  rerender(view("2027-01-24"));
  press("Demande officielle");
  press("Envoyer à la FFBB");
  expect(screen.getByText(/U13 F contre Agde. Nouvelle date : dimanche 24 janvier.*nouvel horaire : 11:00. Motif : « Gymnase fermé »/)).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
  confirm();
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  // Envoyée : pas de seconde demande depuis cette page.
  await waitFor(() => expect((screen.getByRole("button", { name: "Demande officielle" }) as HTMLButtonElement).disabled).toBe(true));
  expect(JSON.stringify(submit.mock.calls[0])).toMatch(/2027-01-24|24\/01\/2027/);
});

it("résultat incertain : le dit, et ne laisse pas envoyer une seconde demande", async () => {
  submit.mockResolvedValue({ outcome: "unknown", message: null });
  render(view("2027-01-17"));
  press("Demande officielle");
  press("Envoyer à la FFBB");
  confirm();
  expect(await screen.findByText(/Résultat incertain/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Demande officielle" }) as HTMLButtonElement).disabled).toBe(true);
  expect(submit).toHaveBeenCalledTimes(1);
});

it("réseau coupé pendant l'envoi : peut-être partie, bloquée ; un refus clair se corrige et se renvoie", async () => {
  submit.mockRejectedValueOnce(new ApiError(400, "BAD_REQUEST", "Motif trop long.")).mockRejectedValue(new ApiUnreachableError(new Error("coupé")));
  render(view("2027-01-17"));
  press("Demande officielle");
  press("Envoyer à la FFBB");
  confirm();
  expect(await screen.findByText("Motif trop long.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  press("Envoyer à la FFBB");
  confirm();
  expect(await screen.findByText(/Résultat incertain/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Demande officielle" }) as HTMLButtonElement).disabled).toBe(true);
});
