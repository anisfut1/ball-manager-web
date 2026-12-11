// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PhotoUploader } from "./PhotoUploader";

const { uploadPhoto } = vi.hoisted(() => ({ uploadPhoto: vi.fn() }));

vi.mock("@/lib/api/browserClient", () => ({ browserApi: { licencies: { uploadPhoto, deletePhoto: vi.fn() } } }));
vi.mock("@/lib/images/compress-photo", () => ({ compressPhoto: vi.fn().mockResolvedValue({ contentType: "image/webp", base64: "AAAA", bytes: 3 }) }));

afterEach(cleanup);

const OLD = "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/old.webp?token=a";
const NEW = "https://abcd1234.supabase.co/storage/v1/object/sign/licencie-photos/new.webp?token=b";

function Harness() {
  const [url, setUrl] = useState<string | null>(OLD);
  return <PhotoUploader clubId="club-1" licencieId="lic-1" name="Lina Martin" photoUrl={url} onChange={setUrl} />;
}

describe("PhotoUploader — après un envoi", () => {
  it("affiche l'URL signée renvoyée par le POST, même après un échec de l'ancienne", async () => {
    uploadPhoto.mockResolvedValue({ photoUrl: NEW });
    const { container } = render(<Harness />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();

    fireEvent.change(screen.getByLabelText("Choisir une photo"), { target: { files: [new File(["x"], "p.png", { type: "image/png" })] } });

    await waitFor(() => expect(container.querySelector("img")?.getAttribute("src")).toBe(NEW));
  });
});
