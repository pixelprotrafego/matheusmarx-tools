import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { loadPdfLib } from "@/lib/pdf-unlock";

const abrir = vi.hoisted(() => vi.fn());
vi.mock("@/lib/pdf-unlock", async (original) => ({
  ...(await original<typeof import("@/lib/pdf-unlock")>()),
  openPdf: abrir,
}));
const avisos = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));
const salvar = vi.hoisted(() => vi.fn());
vi.mock("file-saver", () => ({ saveAs: salvar }));

import PdfFlatten from "@/components/tools/PdfFlatten";

// O jsdom não implementa Blob.arrayBuffer(), que todo navegador tem.
Blob.prototype.arrayBuffer ??= () => Promise.resolve(new TextEncoder().encode("%PDF").buffer as ArrayBuffer);

async function achatar() {
  render(<PdfFlatten />);
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [new File(["%PDF"], "ficha.pdf", { type: "application/pdf" })] },
  });
  fireEvent.click(await screen.findByRole("button", { name: /Achatar formulário/ }));
}

async function pdf(comCampo: boolean) {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.create();
  const page = doc.addPage([200, 200]);
  if (comCampo) {
    const campo = doc.getForm().createTextField("nome");
    campo.setText("Ana");
    campo.addToPage(page, { x: 10, y: 10, width: 100, height: 20 });
  }
  return doc;
}

beforeAll(async () => void (await loadPdfLib()));
beforeEach(() => {
  abrir.mockReset();
  salvar.mockReset();
  Object.values(avisos).forEach((a) => a.mockReset());
});

describe("Achatar formulário", () => {
  it("achata um PDF com campos e entrega o arquivo", async () => {
    const doc = await pdf(true);
    abrir.mockResolvedValue({ doc });
    await achatar();
    await waitFor(() => expect(avisos.success).toHaveBeenCalledWith("Formulário achatado!"));
    expect(salvar).toHaveBeenCalledTimes(1);
    expect(doc.getForm().getFields()).toHaveLength(0);
  });

  it("não diz que deu certo, nem entrega arquivo, quando o achatamento falha", async () => {
    const doc = await pdf(true);
    vi.spyOn(doc.getForm(), "flatten").mockImplementation(() => { throw new Error("aparência ausente"); });
    abrir.mockResolvedValue({ doc });
    await achatar();
    expect(await screen.findByText(/Não foi possível achatar o formulário/)).toBeTruthy();
    expect(avisos.success).not.toHaveBeenCalled();
    expect(salvar).not.toHaveBeenCalled();
  });

  it("avisa quando o PDF não tem formulário e entrega o arquivo mesmo assim", async () => {
    abrir.mockResolvedValue({ doc: await pdf(false) });
    await achatar();
    await waitFor(() => expect(avisos.info).toHaveBeenCalledWith(expect.stringMatching(/não tem formulário/)));
    expect(avisos.success).not.toHaveBeenCalled();
    expect(salvar).toHaveBeenCalledTimes(1);
  });
});
