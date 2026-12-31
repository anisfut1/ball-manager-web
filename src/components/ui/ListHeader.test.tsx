// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ListHeader } from "./ListHeader";

afterEach(cleanup);
const tab = (label: string, active = false) => ({ label, href: `/${label}`, active });

it("pages sœurs : la page ouverte est le titre de la page, les autres restent des liens", () => {
  render(<ListHeader title="Matchs" description="Scores" tabs={[tab("Matchs"), tab("Résultats", true)]} />);
  expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Résultats"]);
  expect(screen.getByRole("link", { current: "page" }).textContent).toBe("Résultats");
});

it("une seule page permise : un titre, pas de navigation", () => {
  render(<ListHeader title="Planning" description="La semaine" tabs={[tab("Planning", true)]} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Planning");
  expect(screen.queryByRole("navigation")).toBeNull();
});
