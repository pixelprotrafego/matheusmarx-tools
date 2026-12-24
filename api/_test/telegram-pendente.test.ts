// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as webhook } from "../telegram.js";
import { deriveWebhookSecret } from "../_lib/telegram.js";
import { HELP_TEXT } from "../_lib/commands.js";
import { setPending } from "../_lib/telegram-state.js";
import { prepararAmbiente, rotasTelegram, simularRede, textosEnviados } from "./helpers.js";

let proximoUpdate = 5000;
const escrever = async (text: string) =>
  webhook(
    new Request("https://tools.exemplo.com/api/telegram", {
      method: "POST",
      body: JSON.stringify({ update_id: proximoUpdate++, message: { chat: { id: 42 }, text } }),
      headers: { "x-telegram-bot-api-secret-token": await deriveWebhookSecret() },
    }),
  );

beforeEach(prepararAmbiente);
afterEach(() => vi.unstubAllGlobals());

it("comando digitado no meio de uma ação pendente roda e cancela a ação", async () => {
  const chamadas = simularRede(rotasTelegram());
  await setPending(42, { op: "split", fileId: "pdf-3", mime: "application/pdf", filename: "a.pdf" });

  await escrever("/help");
  expect(textosEnviados(chamadas)).toEqual([HELP_TEXT]);

  // A ação foi cancelada: o intervalo digitado depois já não vale para ela.
  await escrever("1-2");
  expect(chamadas.some((c) => c.url.includes("getFile"))).toBe(false);
  expect(textosEnviados(chamadas).at(-1)).toContain("/help");
});
