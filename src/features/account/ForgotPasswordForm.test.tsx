// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", async () => ({ ...(await vi.importActual<object>("@/lib/api/errors")), apiFetch }));
const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
afterEach(cleanup);

const send = () => {
  fireEvent.change(screen.getByLabelText(/Adresse email/), { target: { value: "camille@exemple.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Envoyer le lien" }));
};

it("le titre suit l'étape, sans dire si le compte existe", async () => {
  apiFetch.mockResolvedValue(undefined);
  render(<ForgotPasswordForm />);
  expect(screen.getByRole("heading", { level: 1, name: "Mot de passe oublié" })).toBeTruthy();
  send();
  expect(await screen.findByRole("heading", { level: 1, name: "Regarde tes emails" })).toBeTruthy();
  expect(screen.getByText(/^Si un compte existe pour camille@exemple.test/)).toBeTruthy();
});

it("panne : l'erreur s'affiche, l'adresse reste", async () => {
  apiFetch.mockRejectedValue(new Error("réseau"));
  render(<ForgotPasswordForm />);
  send();
  expect(await screen.findByText(/n'a pas pu partir/)).toBeTruthy();
  expect((screen.getByLabelText(/Adresse email/) as HTMLInputElement).value).toBe("camille@exemple.test");
});
