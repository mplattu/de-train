import type { CategoryId } from "./questions";

const ANSWERS_KEY = "de-train.answers.v1";
const SETTINGS_KEY = "de-train.settings.v1";
const RECORDINGS_KEY = "de-train.recordings.v1";

export interface Answer {
  id: string;
  questionId: string;
  text: string;
  createdAt: number;
}

export interface Settings {
  voiceURI: string | null;
  rate: number;
  autoSpeak: boolean;
  showTranslation: boolean;
  listeningMode: boolean;
  categories: CategoryId[];
}

export const DEFAULT_SETTINGS: Settings = {
  voiceURI: null,
  rate: 0.9,
  autoSpeak: true,
  showTranslation: false,
  listeningMode: false,
  categories: [],
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable (e.g. private mode) — the app still works without persistence.
  }
}

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, settings);
}

export function loadAnswers(): Answer[] {
  const answers = read<Answer[]>(ANSWERS_KEY, []);
  return Array.isArray(answers) ? answers : [];
}

export function deleteAnswer(id: string): void {
  write(
    ANSWERS_KEY,
    loadAnswers().filter((a) => a.id !== id),
  );
}

export function clearAnswers(): void {
  localStorage.removeItem(ANSWERS_KEY);
}

// --- Recorded answers: only the latest recording per question is kept ---

export interface StoredRecording {
  audio: string; // data URL
  createdAt: number;
}

type Recordings = Record<string, StoredRecording>;

function loadRecordings(): Recordings {
  const recs = read<Recordings>(RECORDINGS_KEY, {});
  return recs && typeof recs === "object" ? recs : {};
}

export function loadRecording(questionId: string): StoredRecording | null {
  return loadRecordings()[questionId] ?? null;
}

/**
 * Stores the recording as the latest answer to the question. If LocalStorage is full, the
 * oldest recordings of other questions are dropped until it fits. Returns false if it
 * cannot be stored at all.
 */
export function saveRecording(questionId: string, audio: string): boolean {
  const recs = loadRecordings();
  recs[questionId] = { audio, createdAt: Date.now() };
  const others = Object.keys(recs)
    .filter((id) => id !== questionId)
    .sort((a, b) => recs[a].createdAt - recs[b].createdAt);
  for (;;) {
    try {
      localStorage.setItem(RECORDINGS_KEY, JSON.stringify(recs));
      return true;
    } catch {
      const oldest = others.shift();
      if (!oldest) return false;
      delete recs[oldest];
    }
  }
}
