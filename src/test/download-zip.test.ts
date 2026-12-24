import { beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

const salvar = vi.hoisted(() => vi.fn());
vi.mock("file-saver", () => ({ saveAs: salvar }));

import { downloadAsZip } from "@/lib/download";

async function nomesNoZip(nomes: string[]) {
  await downloadAsZip(nomes.map((name) => ({ name, blob: new Blob([name]) })), "tudo.zip");
  const zip = await JSZip.loadAsync(salvar.mock.calls[0][0] as Blob);
  return Object.keys(zip.files);
}

describe("downloadAsZip", () => {
  beforeEach(() => salvar.mockReset());

  it("não perde arquivos com o mesmo nome", async () => {
    // "foto.png" e "foto.jpg" convertidos viram os dois "foto.webp".
    expect(await nomesNoZip(["foto.webp", "foto.webp", "foto.webp"])).toEqual(["foto.webp", "foto (2).webp", "foto (3).webp"]);
  });

  it("trata maiúsculas como o mesmo nome, porque o Windows trata", async () => {
    expect(await nomesNoZip(["Foto.png", "foto.png"])).toEqual(["Foto.png", "foto (2).png"]);
  });

  it("não repete um nome numerado que já existia", async () => {
    expect(await nomesNoZip(["a.png", "a (2).png", "a.png", "sem-extensao", "sem-extensao"])).toEqual([
      "a.png", "a (2).png", "a (3).png", "sem-extensao", "sem-extensao (2)",
    ]);
  });
});
