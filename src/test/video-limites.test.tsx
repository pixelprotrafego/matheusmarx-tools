import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SIZE_LIMITS } from "@/lib/validate-file";

const avisos = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), message: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));
vi.mock("@/lib/bot-detect", () => ({ isLikelyBot: () => false }));
vi.mock("@/lib/download", () => ({ downloadAsZip: vi.fn() }));
vi.mock("@ffmpeg/util", () => ({ fetchFile: async () => new Uint8Array(1) }));

const motor = vi.hoisted(() => ({
  duracao: "00:00:10.00",
  quadros: 10,
  ouvintes: [] as ((e: { message: string }) => void)[],
  exec: vi.fn(),
}));
vi.mock("@/lib/ffmpeg", () => ({
  resetFFmpeg: vi.fn(),
  setProgressHandler: vi.fn(),
  getFFmpeg: async () => ({
    writeFile: async () => {},
    readFile: async () => new Uint8Array(8),
    deleteFile: async () => {},
    listDir: async () => Array.from({ length: motor.quadros }, (_, i) => ({ name: `frame-${i}.png` })),
    on: (_: string, f: (e: { message: string }) => void) => motor.ouvintes.push(f),
    off: () => { motor.ouvintes = []; },
    exec: motor.exec,
  }),
}));

import VideoJoiner from "@/components/tools/VideoJoiner";
import Mp4Cutter from "@/components/tools/Mp4Cutter";
import VideoFrameExtractor from "@/components/tools/VideoFrameExtractor";

function video(nome: string, tamanho = 10) {
  const f = new File(["x"], nome, { type: "video/mp4" });
  Object.defineProperty(f, "size", { value: tamanho });
  return f;
}
const escolher = (...files: File[]) =>
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } });
const usos = () => JSON.parse(localStorage.getItem("mm:rl:v1") ?? "[]").length;
const extracoes = () => motor.exec.mock.calls.filter(([a]) => (a as string[]).some((x) => x.startsWith("fps=")));

beforeEach(() => {
  localStorage.clear();
  avisos.error.mockReset();
  motor.duracao = "00:00:10.00";
  motor.quadros = 10;
  motor.exec.mockReset().mockImplementation(async (args: string[]) => {
    if (args.includes("null")) motor.ouvintes.forEach((f) => f({ message: `  Duration: ${motor.duracao}, start: 0` }));
    return 0;
  });
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

describe("tamanho do vídeo", () => {
  it("VideoJoiner recusa o arquivo grande demais e mantém os outros", () => {
    render(<VideoJoiner />);
    escolher(video("ok.mp4"), video("enorme.mp4", SIZE_LIMITS.video + 1));
    expect(avisos.error).toHaveBeenCalledWith(expect.stringContaining("enorme.mp4"));
    expect(screen.getByText("ok.mp4")).toBeInTheDocument();
    expect(screen.queryByText("enorme.mp4")).toBeNull();
  });

  it("Mp4Cutter recusa o arquivo grande demais", () => {
    render(<Mp4Cutter />);
    escolher(video("enorme.mp4", SIZE_LIMITS.video + 1));
    expect(avisos.error).toHaveBeenCalledWith(expect.stringContaining("2048 MB"));
    expect(screen.queryByText("enorme.mp4")).toBeNull();
  });

  it("arquivo dentro do limite continua entrando", () => {
    render(<Mp4Cutter />);
    escolher(video("ok.mp4", SIZE_LIMITS.video));
    expect(screen.getByText("ok.mp4")).toBeInTheDocument();
  });
});

describe("VideoFrameExtractor", () => {
  const extrair = async (fps: string) => {
    render(<VideoFrameExtractor />);
    escolher(video("aula.mp4"));
    fireEvent.change(await screen.findByRole("spinbutton"), { target: { value: fps } });
    fireEvent.click(screen.getByRole("button", { name: /Extrair frames/ }));
  };

  it.each(["", "0", "-1", "61"])("recusa %j quadros por segundo sem gastar uso", async (fps) => {
    await extrair(fps);
    await waitFor(() => expect(avisos.error).toHaveBeenCalledWith(expect.stringMatching(/entre 0,1 e 60/)));
    expect(motor.exec).not.toHaveBeenCalled();
    expect(usos()).toBe(0);
  });

  it("recusa quadros demais antes de extrair e sem gastar uso", async () => {
    motor.duracao = "01:00:00.00";
    await extrair("1");
    expect(await screen.findByText(/3600 imagens/)).toBeInTheDocument();
    expect(extracoes()).toHaveLength(0);
    expect(usos()).toBe(0);
  });

  it("não entrega pacote cortado quando o arquivo não informa a duração", async () => {
    motor.duracao = "N/A";
    motor.quadros = 1001;
    await extrair("1");
    expect(await screen.findByText(/mais de 1000 imagens/)).toBeInTheDocument();
    expect(avisos.success).not.toHaveBeenCalled();
  });

  it("vídeo normal extrai e gasta um uso", async () => {
    await extrair("0.5");
    await waitFor(() => expect(avisos.success).toHaveBeenCalled());
    expect(extracoes()[0][0]).toContain("fps=0.5");
    expect(usos()).toBe(1);
  });
});
