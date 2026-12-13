// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PollDeletedToast } from "./PollDeletedToast";

const replace = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/c/demo/sondages", useSearchParams: () => new URLSearchParams(search) }));
afterEach(() => {
  cleanup();
  replace.mockClear();
});

describe("PollDeletedToast", () => {
  it("affiche le toast et nettoie l'URL en gardant le scope", () => {
    search = "scope=team&deleted=1";
    render(<PollDeletedToast />);
    expect(screen.getByText("Sondage supprimé")).toBeTruthy();
    expect(replace).toHaveBeenCalledWith("/c/demo/sondages?scope=team");
  });

  it("rien sans le paramètre", () => {
    search = "scope=team";
    render(<PollDeletedToast />);
    expect(screen.queryByText("Sondage supprimé")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });
});
