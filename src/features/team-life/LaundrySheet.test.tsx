// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { LaundryCandidateDto, LaundryDto } from "@/lib/api/teamLife";
import { LaundrySheet } from "./LaundrySheet";
import type { TeamLifeClient } from "./team-life-client";

afterEach(cleanup);
const who = (id: string, firstName: string) => ({ id, firstName, lastName: "Exemple", photoUrl: null });
const candidate = (id: string, name: string, over: Partial<LaundryCandidateDto> = {}): LaundryCandidateDto => ({ licencie: who(id, name), label: `Famille de ${name}`, seasonCount: 0, status: "CONFIRMED", repeat: false, suggested: true, ...over });
const LIST = [candidate("zoe", "Zoé"), candidate("noa", "Noa", { seasonCount: 2, repeat: true, status: "UNCERTAIN" }), candidate("tom", "Tom", { suggested: false, status: "NOT_CONVOKED" })];
const assigned = (id: string, name: string): LaundryDto => ({ assignee: { licencie: who(id, name), label: `Famille de ${name}`, seasonCount: 1, seenAt: null } });

function show(current: LaundryDto["assignee"] = null, over: Partial<TeamLifeClient> = {}) {
  const client = { laundrySuggestions: vi.fn().mockResolvedValue({ candidates: LIST }), assignLaundry: vi.fn().mockResolvedValue(assigned("noa", "Noa")), removeLaundry: vi.fn().mockResolvedValue({ assignee: null }), ...over } as unknown as TeamLifeClient;
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(<LaundrySheet client={client} matchId="m1" current={current} adults={false} onSaved={onSaved} onClose={onClose} />);
  return { client, onSaved, onClose };
}

it("on choisit puis on valide : toucher un nom n'enregistre rien", async () => {
  const { client, onSaved, onClose } = show();
  const noa = await screen.findByRole("radio", { name: /Famille de Noa/ });
  expect(screen.getByText("2 lavages cette saison, dont le match précédent, incertain·e")).toBeTruthy();
  expect(screen.getByText("Aucun lavage cette saison, convocation confirmée")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Choisis une personne" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(noa);
  expect(client.assignLaundry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Choisir Noa" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(assigned("noa", "Noa")));
  expect(client.assignLaundry).toHaveBeenCalledWith("m1", "noa");
  expect(onClose).toHaveBeenCalled();
});

it("les autres joueurs en un appui", async () => {
  show();
  await screen.findByRole("radio", { name: /Famille de Zoé/ });
  expect(screen.queryByRole("radio", { name: /Famille de Tom/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Voir l'autre famille" }));
  expect(screen.getByRole("radio", { name: /Famille de Tom/ })).toBeTruthy();
});

it("« Personne pour l'instant » retire ; la personne désignée reste visible même si elle n'est plus suggérée", async () => {
  const { client, onSaved } = show(assigned("tom", "Tom").assignee);
  expect((await screen.findByRole<HTMLInputElement>("radio", { name: /Famille de Tom/ })).checked).toBe(true);
  expect((screen.getByRole("button", { name: "Déjà désigné·e" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: /Personne pour l'instant/ }));
  fireEvent.click(screen.getByRole("button", { name: "Retirer Tom" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ assignee: null }));
  expect(client.removeLaundry).toHaveBeenCalledWith("m1");
});

it("refus : écrit, le choix reste ; liste vide et panne expliquées", async () => {
  const { onClose } = show(null, { assignLaundry: vi.fn().mockRejectedValue(new Error("Service en panne.")) });
  fireEvent.click(await screen.findByRole("radio", { name: /Famille de Noa/ }));
  fireEvent.click(screen.getByRole("button", { name: "Choisir Noa" }));
  expect(await screen.findByText("Service en panne.")).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  cleanup();
  show(null, { laundrySuggestions: vi.fn().mockResolvedValue({ candidates: [] }) });
  expect(await screen.findByText(/Aucun joueur n'est rattaché/)).toBeTruthy();
  cleanup();
  show(null, { laundrySuggestions: vi.fn().mockRejectedValueOnce(new Error("Liste en panne.")).mockResolvedValue({ candidates: LIST }) });
  fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("radio", { name: /Famille de Zoé/ })).toBeTruthy();
});
