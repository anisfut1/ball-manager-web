// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { saveFbi, refresh } = vi.hoisted(() => ({ saveFbi: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: { saveFbi } } }));
import { FbiCredentials } from "./FbiCredentials";

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
beforeEach(() => {
  vi.resetAllMocks();
  saveFbi.mockResolvedValue({});
});
afterEach(cleanup);

it("déjà connecté : mot de passe vide = gardé, jamais réaffiché ; puis dit quoi faire", async () => {
  render(<FbiCredentials clubId="c" configured username="club-demo" />);
  click(/^Identifiants FBI/);
  expect(screen.getByLabelText<HTMLInputElement>(/^Mot de passe/).value).toBe("");
  fill(/^Identifiant FBI$/, "club-demo-2");
  click("Enregistrer");
  expect(await screen.findByText(/Redémarrez le programme/)).toBeTruthy();
  expect(saveFbi).toHaveBeenCalledWith("c", { username: "club-demo-2", password: undefined });
});

it("première connexion : les deux sont demandés", async () => {
  render(<FbiCredentials clubId="c" configured={false} username={null} />);
  click("Connecter FBI");
  fill(/^Identifiant FBI$/, "club-demo");
  click("Enregistrer");
  expect(await screen.findByText("Le mot de passe est requis.")).toBeTruthy();
  expect(saveFbi).not.toHaveBeenCalled();
  fill(/^Mot de passe/, "exemple");
  click("Enregistrer");
  await waitFor(() => expect(saveFbi).toHaveBeenCalledWith("c", { username: "club-demo", password: "exemple" }));
});
