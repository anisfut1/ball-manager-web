// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const { triggerFfbbSync } = vi.hoisted(() => ({ triggerFfbbSync: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/api/browserClient", () => ({ browserApi: { integrations: { triggerFfbbSync } } }));

import { TriggerFfbbSyncButton } from "./TriggerFfbbSyncButton";

afterEach(cleanup);

it("synchronisation FFBB : le statut est en français", async () => {
  triggerFfbbSync.mockResolvedValue({ status: "success" });
  render(<TriggerFfbbSyncButton clubId="c1" />);
  fireEvent.click(screen.getByRole("button", { name: "Relancer maintenant" }));
  expect(await screen.findByText(/Réussie/)).toBeTruthy();
  expect(screen.queryByText(/success/)).toBeNull();
});
