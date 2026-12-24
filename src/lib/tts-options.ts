/**
 * O que o modelo de voz da Groq (Orpheus, inglês) aceita. A tela, a rota
 * `/api/tts` e o bot leem daqui, para nenhum dos três oferecer algo que os
 * outros recusam.
 *
 * Fonte: https://console.groq.com/docs/text-to-speech/orpheus
 */
export const TTS_VOICES = ["autumn", "diana", "hannah", "austin", "daniel", "troy"] as const;
export const TTS_FORMATS = ["wav"] as const;
export type TtsFormat = (typeof TTS_FORMATS)[number];

/** Tamanho máximo do texto por pedido, contando os marcadores de emoção. */
export const TTS_MAX_CHARS = 200;
