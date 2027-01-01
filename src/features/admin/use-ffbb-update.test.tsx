// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const { triggerFfbbSync } = vi.hoisted(() => ({ triggerFfbbSync: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: { triggerFfbbSync } } }));

import { ActionStatus } from "@/components/ui/ActionStatus";
import { useFfbbUpdate } from "./use-ffbb-update";

function Probe() {
  const { update, status } = useFfbbUpdate("c1");
  return (
    <>
      <button onClick={update}>Mettre à jour maintenant</button>
      <ActionStatus status={status} />
    </>
  );
}

beforeEach(() => void render(<Probe />));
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

it("pendant l'attente, on le dit tout de suite", async () => {
  triggerFfbbSync.mockReturnValue(new Promise(() => undefined));
  update();
  expect(await screen.findByText(/Mise à jour en cours, jusqu'à quelques minutes/)).toBeTruthy();
});

it.each([
  ["FFBB_SYNC_DELEGATED_TO_LOCAL_WORKER", /L'ordinateur du club s'en charge/],
  ["FFBB_SYNC_ALREADY_RUNNING", /déjà en cours/],
])("%s : prise en charge, ce n'est pas un échec", async (code, text) => {
  triggerFfbbSync.mockRejectedValue(new ApiError(409, code, "refus"));
  update();
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});
