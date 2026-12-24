// Gate único combinando detecção de bot + rate limit + honeypot.
// Substitui chamadas diretas a `consume()` nas ferramentas pesadas.

import { check, consume, record, type RateLimitOptions, type RateLimitResult } from "./rate-limit";
import { isLikelyBot } from "./bot-detect";

export type GuardResult = Omit<RateLimitResult, "reason"> & {
  reason?: "hour" | "day" | "bot" | "honeypot";
};

export function guard(tool: string, opts: RateLimitOptions): GuardResult {
  if (isLikelyBot()) {
    return { ok: false, remainingHour: 0, remainingDay: 0, resetInMs: 0, reason: "bot" };
  }
  return consume(tool, opts);
}

/**
 * Mesmo bloqueio do `guard`, mas sem contar o uso. Para a ferramenta que só
 * sabe se vai trabalhar depois de abrir o arquivo (PDF com senha, vídeo longo):
 * confere aqui, abre, e só então chama `countUse`.
 */
export function guardWithoutCounting(tool: string, opts: RateLimitOptions): GuardResult {
  if (isLikelyBot()) {
    return { ok: false, remainingHour: 0, remainingDay: 0, resetInMs: 0, reason: "bot" };
  }
  return check(tool, opts);
}

/** Conta um uso já liberado por `guardWithoutCounting`. */
export const countUse = (tool: string) => record(tool);

/** Mensagem amigável (mas vaga, pra não ensinar o bot). */
export function guardMessage(r: GuardResult): string {
  if (r.reason === "bot") return "Acesso bloqueado por motivo de segurança.";
  if (r.reason === "honeypot") return "Submissão inválida.";
  return "Limite de uso atingido. Tente novamente mais tarde.";
}