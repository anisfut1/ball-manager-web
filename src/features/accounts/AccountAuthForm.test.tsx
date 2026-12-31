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

describe("code reçu par email", () => {
  const code = () => screen.getByLabelText(/Code reçu/) as HTMLInputElement;
  const type = (value: string) => fireEvent.change(code(), { target: { value } });

  it("un code refusé se vide pour laisser la place au suivant ; en panne, il reste", async () => {
    api.signUp.mockResolvedValue({ sent: true });
    api.verifySignUp.mockRejectedValueOnce(new Error("réseau")).mockRejectedValueOnce(new ApiError(400, "CODE_INVALID", "Code faux."));
    submit("sign-up");
    await screen.findByLabelText(/Code reçu/);
    type("111111");
    fireEvent.click(screen.getByRole("button", { name: "Valider le code" }));
    await screen.findByText(/Impossible pour le moment/);
    expect(code().value).toBe("111111");
    fireEvent.click(screen.getByRole("button", { name: "Valider le code" }));
    await screen.findByText("Code faux.");
    expect(code().value).toBe("");
  });

  it("deux appuis sur « Renvoyer le code » : un seul email", async () => {
    api.signUp.mockResolvedValue({ sent: true });
    let done = () => {};
    api.resendSignUpCode.mockReturnValue(new Promise<void>((resolve) => (done = resolve)));
    submit("sign-up");
    const again = await screen.findByRole("button", { name: "Renvoyer le code" });
    fireEvent.click(again);
    fireEvent.click(again);
    expect(api.resendSignUpCode).toHaveBeenCalledTimes(1);
    done();
    expect(await screen.findByText(/Nouveau code envoyé/)).toBeTruthy();
  });

  it("écran quitté pendant l'envoi : la réponse tardive ne change plus l'étape", async () => {
    let done = () => {};
    api.signUp.mockReturnValue(new Promise<void>((resolve) => (done = resolve)));
    const onStep = vi.fn();
    const { container, unmount } = render(<AccountAuthForm clubSlug="demo" onStep={onStep} onAuthenticated={() => {}} />);
    fireEvent.change(container.querySelector("input[type=email]")!, { target: { value: "p@example.test" } });
    fireEvent.change(container.querySelector("input[type=password]")!, { target: { value: "motdepasse1" } });
    fireEvent.submit(container.querySelector("form")!);
    unmount();
    done();
    await Promise.resolve();
    await Promise.resolve();
    expect(onStep).not.toHaveBeenCalled();
  });
});
