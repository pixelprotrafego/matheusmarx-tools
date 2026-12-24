// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as transcrever } from "../transcribe.js";
import { ORIGEM, prepararAmbiente, respostaJson, simularRede } from "./helpers.js";

function pedido(campos: Record<string, string>, comArquivo = true) {
  const form = new FormData();
  if (comArquivo) form.append("file", new File([new Uint8Array(64)], "voz.webm", { type: "audio/webm" }));
  for (const [k, v] of Object.entries(campos)) form.append(k, v);
  return new Request(`${ORIGEM}/api/transcribe`, {
    method: "POST",
    body: form,
    headers: { origin: ORIGEM, "x-real-ip": "2.2.2.2" },
  });
}

beforeEach(prepararAmbiente);
afterEach(() => vi.unstubAllGlobals());

it("pedido inválido não gasta uso nem chega à Groq, e os válidos seguem limitados a 10 por hora", async () => {
  const chamadas = simularRede([[/groq\.com/, () => respostaJson({ text: "ok" })]]);
  for (let i = 0; i < 12; i++) {
    const res = await transcrever(i % 2 ? pedido({}, false) : pedido({ response_format: "xml" }));
    expect(res.status).toBe(400);
  }
  expect(chamadas).toHaveLength(0);

  for (let i = 0; i < 10; i++) expect((await transcrever(pedido({}))).status).toBe(200);
  expect((await transcrever(pedido({}))).status).toBe(429);
  expect(chamadas).toHaveLength(10);
});
