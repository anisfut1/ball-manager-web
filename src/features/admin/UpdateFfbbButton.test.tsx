// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const { triggerFfbbSync } = vi.hoisted(() => ({ triggerFfbbSync: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: { triggerFfbbSync } } }));

import { UpdateFfbbButton } from "./UpdateFfbbButton";

beforeEach(() => void render(<UpdateFfbbButton clubId="c1" />));
afterEach(cleanup);
const update = () => fireEvent.click(screen.getByRole("button", { name: "Mettre à jour maintenant" }));

it.each([
  ["success", "status", "Calendrier à jour"],
  ["partial", "status", "Mise à jour partielle"],
  ["error", "alert", "La mise à jour a échoué"],
])("résultat %s : dit ce qui s'est passé, un échec n'est jamais vert", async (status, role, text) => {
  triggerFfbbSync.mockResolvedValue({ status });
  update();
  expect((await screen.findByText(new RegExp(text))).closest("p")!.getAttribute("role")).toBe(role);
});

it("sans réponse : peut-être encore en cours ; refus de l'API : son message", async () => {
  triggerFfbbSync.mockRejectedValueOnce(new Error("délai")).mockRejectedValueOnce(new ApiError(409, "X", "Déjà en cours."));
  update();
  expect(await screen.findByText(/continue peut-être/)).toBeTruthy();
  update();
  expect((await screen.findByRole("alert")).textContent).toBe("Déjà en cours.");
});
