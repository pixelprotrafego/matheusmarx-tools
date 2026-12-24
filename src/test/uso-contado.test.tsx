import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { loadPdfLib, PdfPasswordError } from "@/lib/pdf-unlock";

/**
 * O uso só pode ser contado quando o PDF abre: a tentativa sem senha e cada
 * senha errada não podem gastar o limite da pessoa.
 */
const abrir = vi.hoisted(() => vi.fn());
vi.mock("@/lib/pdf-unlock", async (original) => ({
  ...(await original<typeof import("@/lib/pdf-unlock")>()),
  openPdfjs: abrir,
  openPdf: abrir,
}));
vi.mock("@/lib/pdfjs-setup", () => ({ pdfjsLib: { AnnotationMode: { ENABLE_STORAGE: 3 } } }));
vi.mock("@/lib/bot-detect", () => ({ isLikelyBot: () => false }));
const avisos = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));

import PdfToImage from "@/components/tools/PdfToImage";
import PdfCompressor from "@/components/tools/PdfCompressor";
import PdfExtractImages from "@/components/tools/PdfExtractImages";

// O jsdom não implementa Blob.arrayBuffer(), que todo navegador tem.
Blob.prototype.arrayBuffer ??= function (this: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result as ArrayBuffer);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsArrayBuffer(this);
  });
};

// O jsdom não tem ResizeObserver, que o controle de qualidade usa.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const usos = (tool: string) =>
  (JSON.parse(localStorage.getItem("mm:rl:v1") ?? "[]") as { tool: string }[]).filter((h) => h.tool === tool).length;

const encher = (tool: string, n: number) =>
  localStorage.setItem("mm:rl:v1", JSON.stringify(Array.from({ length: n }, () => ({ t: Date.now(), tool }))));

function escolher() {
  const pdf = new File(["%PDF"], "a.pdf", { type: "application/pdf" });
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [pdf] } });
}

async function enviarSenha(valor: string) {
  fireEvent.change(await screen.findByLabelText("Senha do PDF"), { target: { value: valor } });
  fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
}

// Carregada antes: a primeira importação sozinha passa do tempo de espera das buscas.
beforeAll(async () => void (await loadPdfLib()));

beforeEach(() => {
  localStorage.clear();
  abrir.mockReset();
  avisos.error.mockReset();
});

describe.each([
  { nome: "PdfToImage", Tela: PdfToImage, tool: "pdf-to-image", porHora: 15, botao: /converter/i },
  { nome: "PdfCompressor", Tela: PdfCompressor, tool: "pdf-compress", porHora: 15, botao: /comprimir/i },
  { nome: "PdfExtractImages", Tela: PdfExtractImages, tool: "pdf-extract-images", porHora: 15, botao: /extrair/i },
])("$nome", ({ Tela, tool, porHora, botao }) => {
  const iniciar = async () => {
    fireEvent.click(await screen.findByRole("button", { name: botao }));
  };

  it("PDF com senha gasta um uso só, e não um por tentativa", async () => {
    abrir
      .mockRejectedValueOnce(new PdfPasswordError("required"))
      .mockRejectedValueOnce(new PdfPasswordError("incorrect"))
      .mockRejectedValueOnce(new PdfPasswordError("incorrect"))
      .mockResolvedValueOnce({ numPages: 0 });
    render(<Tela />);
    escolher();
    await iniciar();
    await enviarSenha("errada");
    await screen.findByText(/Senha incorreta/);
    await enviarSenha("errada de novo");
    await waitFor(() => expect(abrir).toHaveBeenCalledTimes(3));
    expect(usos(tool)).toBe(0);

    await screen.findByText(/Senha incorreta/);
    await enviarSenha("certa");
    await waitFor(() => expect(usos(tool)).toBe(1));
    expect(abrir).toHaveBeenCalledTimes(4);
  });

  it("no limite, bloqueia antes de abrir o PDF", async () => {
    encher(tool, porHora);
    render(<Tela />);
    escolher();
    await iniciar();
    await waitFor(() => expect(avisos.error).toHaveBeenCalled());
    expect(abrir).not.toHaveBeenCalled();
    expect(usos(tool)).toBe(porHora);
  });
});
