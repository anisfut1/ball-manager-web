// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { expectValidHtmlNesting, expectValidHtmlNestingWithMenus } from "./expect-valid-html-nesting";
import { GymAddressLink } from "./GymAddressLink";

afterEach(cleanup);

const ADDRESS = "12 rue de la Paix, 34200 Sète";
const ENC = "12%20rue%20de%20la%20Paix%2C%2034200%20S%C3%A8te";
const PIN = "svg.lucide-map-pin";

describe("GymAddressLink", () => {
  it("sans adresse : épingle décorative et texte, ni bouton ni lien", () => {
    const { container } = render(<GymAddressLink address={null} label="Gymnase Lido" />);
    const pins = container.querySelectorAll(PIN);
    expect(pins).toHaveLength(1);
    expect(pins[0].getAttribute("aria-hidden")).toBe("true");
    expect(pins[0].classList.contains("shrink-0")).toBe(true);
    expect(container.textContent).toBe("Gymnase Lido");
    expect(screen.getByText("Gymnase Lido")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("sans libellé ni adresse : ne rend rien", () => {
    const { container } = render(<GymAddressLink address="  " label="" />);
    expect(container.innerHTML).toBe("");
  });

  it("avec adresse : bouton « Itinéraire vers … », aria-expanded false puis true", () => {
    render(<GymAddressLink address={ADDRESS} label="Lido" />);
    const button = screen.getByRole("button", { name: "Itinéraire vers Lido" });
    expect(button.textContent).toBe("Lido");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("avec adresse : une seule épingle décorative, dans le bouton, avant le texte", () => {
    const { container } = render(<GymAddressLink address={ADDRESS} label="Lido" />);
    const button = screen.getByRole("button", { name: "Itinéraire vers Lido" });
    expect(container.querySelectorAll(PIN)).toHaveLength(1);
    const pin = button.firstElementChild!;
    expect(pin.matches(PIN)).toBe(true);
    expect(pin.getAttribute("aria-hidden")).toBe("true");
    expect(pin.classList.contains("shrink-0")).toBe(true);
  });

  it("HTML valide : menu fermé puis ouvert, et sans adresse", () => {
    const { container } = render(<GymAddressLink address={ADDRESS} label="Lido" />);
    expectValidHtmlNestingWithMenus(container, 1);
    cleanup();
    expectValidHtmlNesting(render(<GymAddressLink address={null} label="Lido" />).container);
  });

  it("adresse sans libellé : l'adresse sert de texte", () => {
    render(<GymAddressLink address={ADDRESS} label="  " />);
    expect(screen.getByRole("button", { name: `Itinéraire vers ${ADDRESS}` })).toBeTruthy();
  });

  it("exactement deux menuitem dans l'ordre, href exacts, nouvel onglet sécurisé", () => {
    render(<GymAddressLink address={ADDRESS} label="Lido" />);
    fireEvent.click(screen.getByRole("button"));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Plans", "Google Maps"]);
    expect(items.map((i) => i.getAttribute("href"))).toEqual([
      `https://maps.apple.com/?daddr=${ENC}`,
      `https://www.google.com/maps/dir/?api=1&destination=${ENC}`,
    ]);
    for (const item of items) {
      expect(item.getAttribute("href")).toMatch(/^https:\/\/(maps\.apple\.com|www\.google\.com\/maps)\//);
      expect(item.getAttribute("target")).toBe("_blank");
      expect(item.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("clic sur un lien : le menu se ferme", () => {
    render(<GymAddressLink address={ADDRESS} label="Lido" />);
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Google Maps" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("sentinelle : aucun href ne contient le libellé", () => {
    render(<GymAddressLink address={ADDRESS} label="GYMNASE SENTINELLE - SETE" />);
    fireEvent.click(screen.getByRole("button"));
    for (const item of screen.getAllByRole("menuitem")) {
      expect(item.getAttribute("href")).not.toContain("SENTINELLE");
    }
  });
});
