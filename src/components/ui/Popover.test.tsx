// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Popover, menuItemClass } from "./Popover";
import { Sheet } from "./Sheet";

afterEach(cleanup);

function Menu({ panelClassName }: { panelClassName?: string }) {
  return (
    <>
      <button>Avant</button>
      <Popover
        label="Menu test"
        panelClassName={panelClassName}
        trigger={({ toggle, ...aria }) => (
          <button type="button" onClick={toggle} {...aria}>
            Ouvrir menu
          </button>
        )}
      >
        {(close) => (
          <>
            <a role="menuitem" href="#a" onClick={close} className={menuItemClass}>Un</a>
            <a role="menuitem" href="#b" onClick={close} className={menuItemClass}>Deux</a>
            <a role="menuitem" href="#c" onClick={close} className={menuItemClass}>Trois</a>
          </>
        )}
      </Popover>
    </>
  );
}

const trigger = () => screen.getByRole("button", { name: "Ouvrir menu" });
const item = (name: string) => screen.getByRole("menuitem", { name });

function openMenu() {
  trigger().focus();
  fireEvent.click(trigger());
}

describe("Popover — focus et clavier", () => {
  it("à l'ouverture, le focus va sur le premier menuitem", () => {
    render(<Menu />);
    openMenu();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(item("Un"));
  });

  it("les flèches font tourner entre les menuitem, en boucle", () => {
    render(<Menu />);
    openMenu();
    fireEvent.keyDown(item("Un"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(item("Deux"));
    fireEvent.keyDown(item("Deux"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(item("Trois"));
    fireEvent.keyDown(item("Trois"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(item("Un"));
    fireEvent.keyDown(item("Un"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(item("Trois"));
  });

  it("Échap ferme et rend le focus au déclencheur", () => {
    render(<Menu />);
    openMenu();
    item("Un").focus();
    fireEvent.keyDown(item("Un"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("choisir un élément ferme et rend le focus au déclencheur", () => {
    render(<Menu />);
    openMenu();
    item("Deux").focus();
    fireEvent.click(item("Deux"));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("un clic à côté ferme sans forcer le focus", () => {
    render(<Menu />);
    openMenu();
    const before = screen.getByRole("button", { name: "Avant" });
    before.focus();
    fireEvent.pointerDown(before);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it("sans nouvelle prop : mêmes attributs ARIA et panneau inchangé", () => {
    render(<Menu />);
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    openMenu();
    const menu = screen.getByRole("menu", { name: "Menu test" });
    expect(menu.className).toContain("min-w-full");
  });

  it("panelClassName est ajoutée au panneau", () => {
    render(<Menu panelClassName="min-w-max" />);
    openMenu();
    expect(screen.getByRole("menu").className).toContain("min-w-max");
  });
});

describe("Popover dans une Sheet", () => {
  function InSheet() {
    const [open, setOpen] = useState(true);
    return (
      <Sheet open={open} onClose={() => setOpen(false)} title="Feuille">
        <Menu />
      </Sheet>
    );
  }

  it("Échap ferme d'abord le menu, puis la Sheet", () => {
    render(<InSheet />);
    openMenu();
    expect(screen.getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(item("Un"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.keyDown(trigger(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
