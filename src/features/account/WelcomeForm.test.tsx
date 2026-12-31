// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const choosePasswordAction = vi.hoisted(() => vi.fn());
vi.mock("@/server/actions/auth", () => ({ choosePasswordAction }));
const { WelcomeForm } = await import("./WelcomeForm");

const assign = vi.fn();
beforeEach(() => {
  vi.stubGlobal("location", { assign });
  choosePasswordAction.mockReset().mockResolvedValue({ status: "done" });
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
  it("retour vers l'espace public : la session ouverte par l'email est fermée", async () => {
    await choose("/public/demo/compte");
    expect(choosePasswordAction).toHaveBeenCalledWith({ tokenHash: "h", type: "recovery", password: "motdepasse1", verified: false, closeAfter: true });
  });

  it("retour vers l'espace club : la session reste ouverte", async () => {
    await choose("/c/demo");
    expect(choosePasswordAction).toHaveBeenCalledWith(expect.objectContaining({ closeAfter: false }));
  });

  it("lien expiré venu de l'espace public : on revient à cet espace, pas à la page de l'espace club", async () => {
    choosePasswordAction.mockResolvedValue({ status: "expired" });
    const { container } = render(<WelcomeForm tokenHash="h" type="recovery" next="/public/demo/compte" submitLabel="Valider" />);
    for (const input of container.querySelectorAll("input")) fireEvent.change(input, { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect((await screen.findByRole("link", { name: /Recevoir un nouveau lien/ })).getAttribute("href")).toBe("/public/demo/compte");
  });

  it("mot de passe refusé : le second essai ne redemande pas de vérifier le lien, qui ne sert qu'une fois", async () => {
    choosePasswordAction.mockResolvedValueOnce({ status: "refused", reason: "same" });
    const { container } = render(<WelcomeForm tokenHash="h" type="recovery" next="/c/demo" submitLabel="Valider" />);
    for (const input of container.querySelectorAll("input")) fireEvent.change(input, { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByText("Choisis un mot de passe différent de l'ancien.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/c/demo"));
    expect(choosePasswordAction).toHaveBeenLastCalledWith(expect.objectContaining({ verified: true }));
  });

  it("site injoignable : on peut réessayer, rien n'est perdu", async () => {
    choosePasswordAction.mockRejectedValueOnce(new Error("réseau"));
    const { container } = render(<WelcomeForm tokenHash="h" type="recovery" next="/c/demo" submitLabel="Valider" />);
    for (const input of container.querySelectorAll("input")) fireEvent.change(input, { target: { value: "motdepasse1" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByText(/temporairement indisponible/)).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
  });
});
