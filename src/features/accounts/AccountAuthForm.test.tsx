// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const api = vi.hoisted(() => ({ signUp: vi.fn(), signIn: vi.fn(), resendSignUpCode: vi.fn(), verifySignUp: vi.fn(), requestPasswordReset: vi.fn() }));
vi.mock("@/lib/api/accounts", () => api);
vi.mock("@/lib/account/client", () => ({ storeAccountSession: vi.fn() }));
const { AccountAuthForm } = await import("./AccountAuthForm");

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const MESSAGE = "Trop de codes faux. Pour ta sécurité, réessaie dans 1 heure.";
const locked = () => new ApiError(429, "SIGNUP_LOCKED", MESSAGE);

function submit(mode: "sign-up" | "sign-in") {
  const { container } = render(<AccountAuthForm clubSlug="demo" initialMode={mode} onAuthenticated={() => {}} />);
  fireEvent.change(container.querySelector("input[type=email]")!, { target: { value: "p@example.test" } });
  fireEvent.change(container.querySelector("input[type=password]")!, { target: { value: "motdepasse1" } });
  fireEvent.submit(container.querySelector("form")!);
}

describe("renvoi du code : « envoyé » seulement si c'est vrai", () => {
  it("adresse bloquée : le message du serveur", async () => {
    api.signUp.mockResolvedValue({ sent: true });
    api.resendSignUpCode.mockRejectedValue(locked());
    submit("sign-up");
    fireEvent.click(await screen.findByRole("button", { name: /Renvoyer/ }));
    expect(await screen.findByText(MESSAGE)).toBeTruthy();
    expect(screen.queryByText(/Nouveau code envoyé/)).toBeNull();
  });

  it("connexion avec une adresse non vérifiée et bloquée : même message", async () => {
    api.signIn.mockRejectedValue(new ApiError(403, "EMAIL_NOT_CONFIRMED", "Adresse pas encore vérifiée."));
    api.resendSignUpCode.mockRejectedValue(locked());
    submit("sign-in");
    expect(await screen.findByText(MESSAGE)).toBeTruthy();
    expect(screen.queryByText(/on vient de t'envoyer un code/)).toBeNull();
  });
});
