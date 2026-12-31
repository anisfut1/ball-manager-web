// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ verifyOtp: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/supabase/browser", () => ({ createBrowserSupabaseClient: () => ({ auth }) }));
const { WelcomeForm } = await import("./WelcomeForm");

const assign = vi.fn();
beforeEach(() => {
  vi.stubGlobal("location", { assign });
  for (const call of Object.values(auth)) call.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function choose(next: string) {
  const { container } = render(<WelcomeForm tokenHash="h" type="recovery" next={next} submitLabel="Valider" />);
  for (const input of container.querySelectorAll("input")) fireEvent.change(input, { target: { value: "motdepasse1" } });
  fireEvent.click(screen.getByRole("button", { name: "Valider" }));
  await waitFor(() => expect(assign).toHaveBeenCalledWith(next));
}

describe("WelcomeForm", () => {
  it("retour vers l'espace public : la session ouverte par l'email, lisible par la page, est fermée", async () => {
    await choose("/public/demo/compte");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("retour vers l'espace club : la session reste ouverte", async () => {
    await choose("/c/demo");
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("lien expiré venu de l'espace public : on revient à cet espace, pas à la page de l'espace club", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const { container } = render(<WelcomeForm tokenHash="h" type="recovery" next="/public/demo/compte" submitLabel="Valider" />);
    for (const input of container.querySelectorAll("input")) fireEvent.change(input, { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect((await screen.findByRole("link", { name: /Recevoir un nouveau lien/ })).getAttribute("href")).toBe("/public/demo/compte");
  });
});
