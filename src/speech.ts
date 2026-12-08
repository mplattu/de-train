// Text-to-speech (speechSynthesis) and optional speech recognition for dictating answers.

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

// --- Speech recognition (Chrome/Edge/Safari expose it, Firefox does not) ---

interface RecognitionResultEvent extends Event {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: Event & { error?: string }) => void) | null;
}

type RecognitionCtor = new () => Recognition;

const RecognitionImpl: RecognitionCtor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition;

export const recognitionSupported = RecognitionImpl !== undefined;

export interface Dictation {
  stop(): void;
}

/**
 * Starts dictation in German. `onText` receives the final text recognised so far plus the
 * current interim fragment, so the caller can show live feedback.
 */
export function startDictation(handlers: {
  onText: (finalText: string, interim: string) => void;
  onEnd: () => void;
  onError: (error: string) => void;
}): Dictation | null {
  if (!RecognitionImpl) return null;
  const rec = new RecognitionImpl();
  rec.lang = LANG;
  rec.continuous = true;
  rec.interimResults = true;
  let finalText = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      const transcript = result[0].transcript;
      if (result.isFinal) finalText += (finalText ? " " : "") + transcript.trim();
      else interim += transcript;
    }
    handlers.onText(finalText, interim.trim());
  };
  rec.onerror = (e) => handlers.onError(e.error ?? "unknown");
  rec.onend = handlers.onEnd;
  rec.start();
  return { stop: () => rec.stop() };
}
