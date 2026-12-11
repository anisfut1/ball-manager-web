// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PhotoWithFallback } from "./PhotoWithFallback";

const URL_A = "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/a.webp?token=a";
const URL_B = "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/a.webp?token=b";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const view = (src: string | null) => <PhotoWithFallback src={src} alt="" fallback={<span>LM</span>} />;

describe("PhotoWithFallback", () => {
  it("affiche l'URL reçue telle quelle", () => {
    const { container } = render(view(URL_A));
    expect(container.querySelector("img")!.getAttribute("src")).toBe(URL_A);
    expect(container.textContent).toBe("");
  });

  it("src null : repli, aucune image", () => {
    const { container } = render(view(null));
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("LM");
  });

  it("onError : repli à la place de l'image", () => {
    const { container } = render(view(URL_A));
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("LM");
  });

  it("nouvelle URL après un échec : l'image est retentée", () => {
    const { container, rerender } = render(view(URL_A));
    fireEvent.error(container.querySelector("img")!);
    rerender(view(URL_B));
    expect(container.querySelector("img")!.getAttribute("src")).toBe(URL_B);
  });

  it("image déjà en échec au montage (avant hydratation) : repli", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    const { container } = render(view(URL_A));
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("LM");
  });
});
