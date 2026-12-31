// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClubFinder } from "./ClubFinder";

afterEach(cleanup);
const club = (n: number, name = `Club ${n}`) => ({ slug: `club-${n}`, name, logoUrl: null });
const many = [...Array.from({ length: 49 }, (_, i) => club(i + 1)), club(50, "Étoile du Port")];
const shown = () => screen.queryAllByRole("link").map((link) => link.getAttribute("href"));

describe("Trouvez votre club", () => {
  it("un seul club : il ouvre sa page, sans recherche", () => {
    render(<ClubFinder clubs={[club(1)]} />);
    expect(shown()).toEqual(["/public/club-1"]);
    expect(screen.getByText("Ouvrir la page du club")).toBeTruthy();
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("jusqu'à six clubs : tous, sans recherche ; à partir de sept : recherche", () => {
    render(<ClubFinder clubs={many.slice(0, 6)} />);
    expect(shown()).toHaveLength(6);
    expect(screen.queryByRole("searchbox")).toBeNull();
    cleanup();
    render(<ClubFinder clubs={many.slice(0, 7)} />);
    expect(screen.getByLabelText("Nom de votre club")).toBeTruthy();
    expect(screen.getByText("Voir les 7 clubs")).toBeTruthy();
  });

  it("recherche : les clubs trouvés, leur nombre annoncé, puis la liste revient", () => {
    render(<ClubFinder clubs={many} />);
    const input = screen.getByLabelText("Nom de votre club");
    fireEvent.change(input, { target: { value: "etoile" } });
    expect(shown()).toEqual(["/public/club-50"]);
    expect(screen.getByRole("status").textContent).toBe("1 club");
    fireEvent.change(input, { target: { value: "sette" } });
    expect(shown()).toEqual([]);
    expect(screen.getByRole("status").textContent).toBe("Aucun club à ce nom");
    expect(screen.getByText(/demandez à votre club/)).toBeTruthy();
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByText("Voir les 50 clubs")).toBeTruthy();
  });

  it("aucun club (API en panne) : rien, plutôt qu'une liste vide", () => {
    expect(render(<ClubFinder clubs={[]} />).container.innerHTML).toBe("");
  });
});
