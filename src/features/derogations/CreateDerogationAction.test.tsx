// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CreateDerogationAction, type FormState } from "./CreateDerogationAction";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: {} }));

const submit = vi.fn();
const slot = (dateDerogation: string, horaire: string): Partial<FormState> => ({ modifierDate: true, dateDerogation, modifierHoraire: true, horaire, motif: "Gymnase indisponible" });
const action = (initial: Partial<FormState>) => <CreateDerogationAction clubId="club-1" matchId="match-1" submit={submit} initial={initial} />;
const open = () => fireEvent.click(screen.getByRole("button", { name: "Créer une dérogation" }));
const send = () => fireEvent.click(screen.getByRole("button", { name: "Envoyer à la FFBB" }));

beforeEach(() => submit.mockReset().mockResolvedValue({ outcome: "success" }));
afterEach(cleanup);

it("créneau changé dans la conversation avant l'ouverture : le formulaire prend le nouveau", async () => {
  const { rerender } = render(action(slot("2027-02-06", "14:00")));
  rerender(action(slot("2027-02-13", "16:30")));
  open();
  send();
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0]![0]).toMatchObject({ dateDerogation: "13/02/2027", horaire: "16:30" });
});

it("créneau changé formulaire ouvert : ce qui a été saisi reste, le reste suit", async () => {
  const { rerender } = render(action(slot("2027-02-06", "14:00")));
  open();
  fireEvent.change(screen.getByLabelText("Nouvel horaire"), { target: { value: "18:00" } });
  rerender(action(slot("2027-02-13", "16:30")));
  send();
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0]![0]).toMatchObject({ dateDerogation: "13/02/2027", horaire: "18:00" });
});

it("« Annuler » oublie la saisie", () => {
  render(action(slot("2027-02-06", "14:00")));
  open();
  fireEvent.change(screen.getByLabelText("Nouvel horaire"), { target: { value: "18:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  open();
  expect(screen.getByLabelText<HTMLInputElement>("Nouvel horaire").value).toBe("14:00");
});
