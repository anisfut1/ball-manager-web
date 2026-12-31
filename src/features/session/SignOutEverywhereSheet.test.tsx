// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const mocks = vi.hoisted(() => ({ token: vi.fn(), close: vi.fn(), local: vi.fn() }));
vi.mock("@/lib/api/auth.browser", () => ({ getBrowserAccessToken: mocks.token }));
vi.mock("@/lib/api/accounts", () => ({ closeEverySession: mocks.close }));
vi.mock("./sign-out", () => ({ leaveClubSpace: mocks.local }));
const { SignOutEverywhereSheet } = await import("./SignOutEverywhereSheet");

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset().mockResolvedValue(undefined);
  mocks.token.mockResolvedValue("acces");
  render(<SignOutEverywhereSheet open onClose={() => undefined} clubSlugs={["demo"]} />);
});
afterEach(cleanup);
const confirm = () => fireEvent.click(screen.getByRole("button", { name: "Déconnecter tous les appareils" }));

it("rien avant la confirmation ; ensuite tous les appareils, puis celui-ci", async () => {
  expect(mocks.close).not.toHaveBeenCalled();
  confirm();
  await waitFor(() => expect(mocks.local).toHaveBeenCalled());
  expect(mocks.close).toHaveBeenCalledWith("acces");
  expect(mocks.local).toHaveBeenCalledWith(["demo"]);
  expect(mocks.close.mock.invocationCallOrder[0]!).toBeLessThan(mocks.local.mock.invocationCallOrder[0]!);
});

it("API en panne : on le dit, et on reste connecté pour réessayer", async () => {
  mocks.close.mockRejectedValue(new ApiError(503, "SIGN_OUT_UNAVAILABLE", "x"));
  confirm();
  expect(await screen.findByText(/n'a pas abouti/)).toBeTruthy();
  expect(mocks.local).not.toHaveBeenCalled();
});

it("session finie sur cet appareil : jamais présenté comme réussi, les autres sont peut-être ouverts", async () => {
  mocks.close.mockRejectedValue(new ApiError(401, "UNAUTHORIZED", "x"));
  confirm();
  expect(await screen.findByText(/Reconnectez-vous, puis recommencez/)).toBeTruthy();
  mocks.token.mockResolvedValue(null);
  mocks.close.mockClear();
  confirm();
  await waitFor(() => expect(screen.getByText(/Reconnectez-vous, puis recommencez/)).toBeTruthy());
  expect(mocks.close).not.toHaveBeenCalled();
  expect(mocks.local).not.toHaveBeenCalled();
});
