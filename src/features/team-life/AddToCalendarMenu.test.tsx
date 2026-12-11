// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLUB_MANAGER_API_URL } from "@/lib/api/config";
import { buildTeamCalendarLinks } from "@/lib/calendar/build-team-calendar-links";
import { AddToCalendarMenu } from "./AddToCalendarMenu";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const props = { clubSlug: "sc-sete-basket", clubName: "SC Sète Basket", teamId: "26506c73-6595-448f-8441-489122bf3e44", teamName: "U15 2 M" };
const links = buildTeamCalendarLinks({ apiBaseUrl: CLUB_MANAGER_API_URL, clubSlug: props.clubSlug, teamId: props.teamId, calendarName: "SC Sète Basket — U15 2 M" });

const trigger = () => screen.getByRole("button", { name: "Ajouter à mon agenda" });
const open = () => fireEvent.click(trigger());

function stubClipboard(writeText: (t: string) => Promise<void>) {
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
}

describe("AddToCalendarMenu", () => {
  it("affiche le bouton libellé, menu fermé", () => {
    render(<AddToCalendarMenu {...props} />);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("ouvre un menu avec les 4 entrées et les bons href", () => {
    render(<AddToCalendarMenu {...props} />);
    open();
    expect(screen.getAllByRole("menuitem")).toHaveLength(4);
    expect(screen.getByRole("menuitem", { name: "Google Agenda" }).getAttribute("href")).toBe(links.googleUrl);
    expect(screen.getByRole("menuitem", { name: "Apple / iCal" }).getAttribute("href")).toBe(links.webcalUrl);
    expect(screen.getByRole("menuitem", { name: "Outlook" }).getAttribute("href")).toBe(links.outlookUrl);
    expect(screen.getByRole("menuitem", { name: "Copier le lien" })).toBeTruthy();
  });

  it("Google et Outlook : target _blank + rel noopener noreferrer ; Apple sans target", () => {
    render(<AddToCalendarMenu {...props} />);
    open();
    for (const name of ["Google Agenda", "Outlook"]) {
      const a = screen.getByRole("menuitem", { name });
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
    expect(screen.getByRole("menuitem", { name: "Apple / iCal" }).hasAttribute("target")).toBe(false);
  });

  it("le nom de l'agenda Outlook est « club — équipe »", () => {
    render(<AddToCalendarMenu {...props} />);
    open();
    const href = screen.getByRole("menuitem", { name: "Outlook" }).getAttribute("href")!;
    expect(new URL(href).searchParams.get("name")).toBe("SC Sète Basket — U15 2 M");
  });

  it("Copier le lien : copie httpsUrl et affiche « Lien copié »", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<AddToCalendarMenu {...props} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Copier le lien" }));
    await waitFor(() => expect(screen.getByText("Lien copié")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(links.httpsUrl);
    expect(screen.getByText("Lien copié").closest('[aria-live="polite"]')).toBeTruthy();
    expect(screen.getByText("Lien copié").closest('[role="menu"]')).toBeNull();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("Copier le lien : presse-papiers refusé → message d'échec", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    render(<AddToCalendarMenu {...props} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Copier le lien" }));
    await waitFor(() => expect(screen.getByText(/Copie impossible/)).toBeTruthy());
    expect(screen.queryByText("Lien copié")).toBeNull();
    expect(screen.getByText(/Copie impossible/).closest('[aria-live="polite"]')).toBeTruthy();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("Échap ferme le menu et rend le focus au bouton", () => {
    render(<AddToCalendarMenu {...props} />);
    trigger().focus();
    open();
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Google Agenda" }));
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Google Agenda" }), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("la ligne d'aide est présente, hors du menu", () => {
    render(<AddToCalendarMenu {...props} />);
    open();
    const help = screen.getByText("La mise à jour peut prendre quelques heures selon votre agenda.");
    expect(help.closest('[role="menu"]')).toBeNull();
  });

  it("le menu ne contient que des éléments role=menuitem", () => {
    render(<AddToCalendarMenu {...props} />);
    open();
    const children = Array.from(screen.getByRole("menu").children);
    expect(children).toHaveLength(4);
    for (const child of children) expect(child.getAttribute("role")).toBe("menuitem");
  });
});
