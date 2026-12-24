import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useVoiceStatus, VoiceUnavailable } from "@/components/tools/shared/VoiceAvailability";
import { getVoiceStatus, resetVoiceStatusForTests } from "@/lib/voice-api";

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

beforeEach(resetVoiceStatusForTests);
afterEach(() => vi.unstubAllGlobals());

function Tela() {
  const voz = useVoiceStatus();
  if (!voz) return <p>perguntando</p>;
  return voz.available === false ? <VoiceUnavailable reason={voz.reason} /> : <p>pronto para usar</p>;
}

describe("disponibilidade da voz depois de uma falha passageira", () => {
  it("queda de rede não fica guardada", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(json({ ok: true, voice: true })));
    expect(await getVoiceStatus()).toMatchObject({ available: false });
    expect(await getVoiceStatus()).toEqual({ available: true });
  });

  it("erro 5xx do servidor não fica guardado", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response("Bad gateway", { status: 502 }))
      .mockResolvedValueOnce(json({ ok: true, voice: true })));
    expect(await getVoiceStatus()).toMatchObject({ available: false });
    expect(await getVoiceStatus()).toEqual({ available: true });
  });

  it("instalação sem servidor continua perguntando uma vez só", async () => {
    const f = vi.fn(async () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } }));
    vi.stubGlobal("fetch", f);
    await getVoiceStatus();
    await getVoiceStatus();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("o aviso oferece tentar de novo e a ferramenta volta sem recarregar a página", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(json({ ok: true, voice: true })));
    render(<Tela />);
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(screen.getByText("pronto para usar")).toBeInTheDocument());
  });
});
