// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SupportPage from "./page";

afterEach(cleanup);

describe("/support", () => {
  it("lie la page de suppression de compte", () => {
    render(<SupportPage />);
    expect(screen.getByRole("link", { name: "Suppression de compte" }).getAttribute("href")).toBe("/suppression-compte");
    const text = document.body.textContent ?? "";
    expect(text).toContain("efface la session du téléphone");
    expect(text).not.toContain("voir la page Confidentialité");
  });
});
