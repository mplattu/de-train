import type { CategoryId } from "./questions";

const ANSWERS_KEY = "de-train.answers.v1";
const SETTINGS_KEY = "de-train.settings.v1";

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

export function addAnswer(questionId: string, text: string): Answer {
  const answer: Answer = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    questionId,
    text,
    createdAt: Date.now(),
  };
  write(ANSWERS_KEY, [...loadAnswers(), answer]);
  return answer;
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
