// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("next/navigation", async () => (await import("@/lib/ui/navigation.fixture")).navigationMock("/c/demo/sondages", { replace: navigate, push: navigate, refresh: vi.fn() }));
import { PollDeletedToast } from "./PollDeletedToast";

afterEach(cleanup);
const open = (query: string) => {
  window.history.replaceState(null, "", `/c/demo/sondages?${query}`);
  render(<PollDeletedToast />);
};

describe("PollDeletedToast", () => {
  it("dit la suppression et nettoie l'adresse sans naviguer : la page gardée 30 s montrerait encore le sondage", () => {
    open("scope=team&deleted=1");
    expect(screen.getByText("Sondage supprimé")).toBeTruthy();
    expect(window.location.search).toBe("?scope=team");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("rien sans le paramètre", () => {
    open("scope=team");
    expect(screen.queryByText("Sondage supprimé")).toBeNull();
  });
});
