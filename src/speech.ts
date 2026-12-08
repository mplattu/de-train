// Text-to-speech (speechSynthesis) for reading questions aloud.

const LANG = "de-DE";

export const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

/** Resolves with the German voices once the browser has loaded them (some load asynchronously). */
export function getGermanVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported) return Promise.resolve([]);
  const pick = () => speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("de"));
  const now = pick();
  if (speechSynthesis.getVoices().length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(pick());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export interface SpeakOptions {
  voiceURI: string | null;
  rate: number;
  onEnd?: () => void;
}

export function speak(text: string, { voiceURI, rate, onEnd }: SpeakOptions): void {
  if (!ttsSupported) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANG;
  utterance.rate = rate;
  const voice = speechSynthesis
    .getVoices()
    .find((v) => v.voiceURI === voiceURI && v.lang.toLowerCase().startsWith("de"));
  if (voice) utterance.voice = voice;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (ttsSupported) speechSynthesis.cancel();
}
