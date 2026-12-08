import "./style.css";
import { CATEGORIES, QUESTIONS, type CategoryId, type Question } from "./questions";
import {
  clearAnswers,
  deleteAnswer,
  loadAnswers,
  loadRecording,
  loadSettings,
  saveRecording,
  saveSettings,
  type Settings,
} from "./storage";
import { getGermanVoices, speak, stopSpeaking, ttsSupported } from "./speech";
import { recordingSupported, startRecording, type Recording } from "./recorder";

/** Recordings are capped so they stay small enough for LocalStorage. */
const MAX_RECORDING_SECONDS = 120;

type View = "train" | "history" | "settings";

const state = {
  view: "train" as View,
  settings: loadSettings(),
  started: false,
  deck: [] as string[],
  roundSize: 0,
  current: null as Question | null,
  revealed: false,
  translationVisible: false,
  speaking: false,
  recording: null as { rec: Recording; questionId: string; startedAt: number; timer: number } | null,
  recordPending: false,
  recordError: "",
  player: null as HTMLAudioElement | null,
  voices: [] as SpeechSynthesisVoice[],
};

const questionById = new Map(QUESTIONS.map((q) => [q.id, q]));
const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? id;

const viewEl = document.querySelector<HTMLElement>("#view")!;

// ---------- helpers ----------

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function updateSettings(patch: Partial<Settings>): void {
  state.settings = { ...state.settings, ...patch };
  saveSettings(state.settings);
}

function activePool(): Question[] {
  const cats = state.settings.categories;
  return cats.length === 0 ? QUESTIONS : QUESTIONS.filter((q) => cats.includes(q.category));
}

function rebuildDeck(): void {
  const ids = shuffle(activePool().map((q) => q.id));
  // Avoid asking the same question twice in a row across rounds.
  if (ids.length > 1 && ids[0] === state.current?.id) ids.push(ids.shift()!);
  state.deck = ids;
  state.roundSize = ids.length;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// ---------- training actions ----------

function nextQuestion(): void {
  void finishRecording();
  stopPlayback();
  stopSpeaking();
  if (state.deck.length === 0) rebuildDeck();
  const id = state.deck.shift();
  state.current = id ? (questionById.get(id) ?? null) : null;
  state.revealed = false;
  state.translationVisible = state.settings.showTranslation;
  state.recordError = "";
  state.speaking = false;
  render();
  if (state.current && state.settings.autoSpeak) readAloud();
}

function readAloud(): void {
  if (!state.current) return;
  if (state.speaking) {
    stopSpeaking();
    state.speaking = false;
    render();
    return;
  }
  state.speaking = true;
  speak(state.current.de, {
    voiceURI: state.settings.voiceURI,
    rate: state.settings.rate,
    onEnd: () => {
      state.speaking = false;
      updateSpeakButton();
    },
  });
  updateSpeakButton();
}

function updateSpeakButton(): void {
  const btn = document.querySelector<HTMLButtonElement>("#speak");
  if (btn) btn.innerHTML = state.speaking ? "⏹ Stop" : "🔊 Read aloud";
}

function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function recordButtonLabel(): string {
  if (state.recording) return `⏹ Stop recording (${formatDuration(Date.now() - state.recording.startedAt)})`;
  return state.recordPending ? "⏺ Starting…" : "⏺ Record answer";
}

async function toggleRecording(): Promise<void> {
  if (state.recording) {
    await finishRecording();
    return;
  }
  if (!state.current || state.recordPending) return;
  const questionId = state.current.id;
  stopSpeaking();
  state.speaking = false;
  stopPlayback();
  state.recordError = "";
  state.recordPending = true;
  render();
  let rec: Recording;
  try {
    rec = await startRecording();
  } catch {
    state.recordPending = false;
    state.recordError =
      "Could not access the microphone. Allow microphone access in your browser settings to record answers.";
    render();
    return;
  }
  state.recordPending = false;
  // The trainee may have moved on while the permission prompt was open.
  if (state.current?.id !== questionId || state.view !== "train") {
    rec.cancel();
    render();
    return;
  }
  const startedAt = Date.now();
  const timer = window.setInterval(() => {
    if (Date.now() - startedAt >= MAX_RECORDING_SECONDS * 1000) {
      void finishRecording();
      return;
    }
    const btn = document.querySelector<HTMLButtonElement>("#record");
    if (btn) btn.textContent = recordButtonLabel();
  }, 250);
  state.recording = { rec, questionId, startedAt, timer };
  render();
}

/** Stops an ongoing recording and stores it as the latest answer to its question. */
async function finishRecording(): Promise<void> {
  const r = state.recording;
  if (!r) return;
  state.recording = null;
  clearInterval(r.timer);
  render();
  const audio = await r.rec.stop();
  if (!saveRecording(r.questionId, audio)) {
    state.recordError = "The recording is too large to be stored in this browser.";
  }
  render();
}

function stopPlayback(): void {
  if (!state.player) return;
  state.player.pause();
  state.player = null;
}

function togglePlayback(): void {
  if (state.player) {
    stopPlayback();
    render();
    return;
  }
  const latest = state.current && loadRecording(state.current.id);
  if (!latest) return;
  stopSpeaking();
  state.speaking = false;
  const player = new Audio(latest.audio);
  const done = () => {
    if (state.player !== player) return;
    state.player = null;
    render();
  };
  player.onended = done;
  player.onerror = done;
  state.player = player;
  player.play().catch(done);
  render();
}

// ---------- views ----------

function renderCategoryChips(): string {
  const selected = state.settings.categories;
  const chip = (id: string, label: string, active: boolean) =>
    `<button class="chip ${active ? "active" : ""}" data-cat="${id}" aria-pressed="${active}">${esc(label)}</button>`;
  return `<div class="chips" role="group" aria-label="Topics">
    ${chip("all", "Alle Themen", selected.length === 0)}
    ${CATEGORIES.map((c) => chip(c.id, c.label, selected.includes(c.id))).join("")}
  </div>`;
}

function renderTrain(): string {
  if (!state.started) {
    return `
      <section class="card intro">
        <h2>Practise your au pair interview</h2>
        <p>You will hear typical questions a host family might ask — in German. Answer each one
        out loud, just like in a real interview call.</p>
        <ul>
          <li>🔊 Questions are read aloud with your browser's German voice.</li>
          <li>⏺ Record your spoken answer and listen to how you sound.</li>
          <li>📚 Review and improve your saved answers under <em>My answers</em>.</li>
        </ul>
        ${ttsSupported ? "" : `<p class="warn">Your browser does not support speech output. You can still practise with the text.</p>`}
        ${renderCategoryChips()}
        <button class="primary big" id="start">Start training</button>
      </section>`;
  }

  const q = state.current;
  if (!q) {
    return `<section class="card"><p>No questions in the selected topics.</p>${renderCategoryChips()}</section>`;
  }

  const hidden = state.settings.listeningMode && !state.revealed;
  const position = state.roundSize - state.deck.length;
  const latest = loadRecording(q.id);

  return `
    ${renderCategoryChips()}
    <section class="card question-card">
      <div class="meta">
        <span class="tag">${esc(categoryLabel(q.category))}</span>
        <span class="progress">Frage ${position} / ${state.roundSize}</span>
      </div>
      ${
        hidden
          ? `<div class="hidden-q">
               <p>🎧 Listening mode — the question text is hidden.</p>
               <button class="ghost" id="reveal">Show text</button>
             </div>`
          : `<h2 class="question" lang="de">${esc(q.de)}</h2>`
      }
      ${state.translationVisible && !hidden ? `<p class="translation">${esc(q.en)}</p>` : ""}
      <div class="actions">
        ${ttsSupported ? `<button id="speak">${state.speaking ? "⏹ Stop" : "🔊 Read aloud"}</button>` : ""}
        ${hidden ? "" : `<button class="ghost" id="translate">${state.translationVisible ? "Hide translation" : "🌐 Translation"}</button>`}
        <button class="ghost" id="next">Nächste Frage ⏭</button>
      </div>
    </section>

    <section class="card answer-card">
      <strong>Deine Antwort</strong>
      ${
        recordingSupported
          ? `<p class="hint">Answer out loud and record yourself, then listen to your answer.</p>
             <div class="actions">
               <button id="record" class="${state.recording ? "recording" : "primary"}" ${state.recordPending ? "disabled" : ""}>${recordButtonLabel()}</button>
               <button id="play" ${latest && !state.recording ? "" : "disabled"}>${state.player ? "⏹ Stop" : "▶ Listen to my answer"}</button>
             </div>
             <p class="hint">${latest ? `Latest recording: <time>${formatDate(latest.createdAt)}</time>` : "No recording for this question yet."}</p>`
          : `<p class="warn">Your browser does not support audio recording.</p>`
      }
      ${state.recordError ? `<p class="warn">${esc(state.recordError)}</p>` : ""}
    </section>`;
}

function renderHistory(): string {
  const answers = loadAnswers();
  if (answers.length === 0) {
    return `<section class="card"><h2>My answers</h2><p>You have not saved any answers yet.</p></section>`;
  }
  const groups = new Map<string, typeof answers>();
  for (const a of [...answers].sort((x, y) => y.createdAt - x.createdAt)) {
    const list = groups.get(a.questionId) ?? [];
    list.push(a);
    groups.set(a.questionId, list);
  }
  return `
    <section class="card">
      <div class="history-head">
        <h2>My answers <small>(${answers.length})</small></h2>
        <div class="actions">
          <button class="ghost" id="export">⬇ Export</button>
          <button class="danger" id="clear">Delete all</button>
        </div>
      </div>
    </section>
    ${[...groups.entries()]
      .map(([qid, list]) => {
        const q = questionById.get(qid);
        return `<section class="card history-item">
          <div class="meta">${q ? `<span class="tag">${esc(categoryLabel(q.category))}</span>` : ""}</div>
          <h3 lang="de">${esc(q?.de ?? qid)}</h3>
          ${q ? `<p class="translation">${esc(q.en)}</p>` : ""}
          <ul class="answers">
            ${list
              .map(
                (a) => `<li>
                  <time>${formatDate(a.createdAt)}</time>
                  <p lang="de">${esc(a.text)}</p>
                  <div class="actions small">
                    ${ttsSupported ? `<button class="ghost" data-play="${a.id}">🔊 Listen</button>` : ""}
                    <button class="ghost" data-delete="${a.id}">Delete</button>
                  </div>
                </li>`,
              )
              .join("")}
          </ul>
        </section>`;
      })
      .join("")}`;
}

function renderSettings(): string {
  const s = state.settings;
  const voiceOptions = state.voices
    .map(
      (v) =>
        `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`,
    )
    .join("");
  return `
    <section class="card settings">
      <h2>Settings</h2>
      ${
        ttsSupported
          ? `<label>German voice
              <select id="voice">
                <option value="">Browser default</option>
                ${voiceOptions}
              </select>
            </label>
            ${state.voices.length === 0 ? `<p class="warn">No German voice found. Your browser may fall back to another voice — consider installing a German voice in your operating system.</p>` : ""}
            <label>Speaking speed: <output id="rate-out">${s.rate.toFixed(2)}×</output>
              <input type="range" id="rate" min="0.5" max="1.3" step="0.05" value="${s.rate}" />
            </label>
            <button id="test-voice">🔊 Test voice</button>`
          : `<p class="warn">Speech output is not supported in this browser.</p>`
      }
      <label class="check"><input type="checkbox" id="autoSpeak" ${s.autoSpeak ? "checked" : ""}/> Read each new question aloud automatically</label>
      <label class="check"><input type="checkbox" id="listeningMode" ${s.listeningMode ? "checked" : ""}/> Listening mode — hide the question text until I reveal it</label>
      <label class="check"><input type="checkbox" id="showTranslation" ${s.showTranslation ? "checked" : ""}/> Always show the English translation</label>
      <p class="hint">Settings and answers are stored only in this browser (LocalStorage).</p>
    </section>`;
}

function render(): void {
  document.querySelectorAll<HTMLButtonElement>("nav button").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === state.view);
  });
  viewEl.innerHTML =
    state.view === "train" ? renderTrain() : state.view === "history" ? renderHistory() : renderSettings();
}

// ---------- events (delegated) ----------

document.querySelector("nav")!.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-view]");
  if (!btn) return;
  stopSpeaking();
  state.speaking = false;
  stopPlayback();
  state.view = btn.dataset.view as View;
  render();
  void finishRecording();
});

viewEl.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>("button");
  if (!target) return;

  const cat = target.dataset.cat;
  if (cat) {
    const current = state.settings.categories;
    let next: CategoryId[];
    if (cat === "all") next = [];
    else if (current.includes(cat as CategoryId)) next = current.filter((c) => c !== cat);
    else next = [...current, cat as CategoryId];
    if (next.length === CATEGORIES.length) next = [];
    updateSettings({ categories: next });
    rebuildDeck();
    if (state.started) nextQuestion();
    else render();
    return;
  }

  if (target.dataset.play) {
    const a = loadAnswers().find((x) => x.id === target.dataset.play);
    if (a) speak(a.text, { voiceURI: state.settings.voiceURI, rate: state.settings.rate });
    return;
  }
  if (target.dataset.delete) {
    if (confirm("Delete this answer?")) {
      deleteAnswer(target.dataset.delete);
      render();
    }
    return;
  }

  switch (target.id) {
    case "start":
      state.started = true;
      rebuildDeck();
      nextQuestion();
      break;
    case "next":
      nextQuestion();
      break;
    case "speak":
      readAloud();
      break;
    case "reveal":
      state.revealed = true;
      render();
      break;
    case "translate":
      state.translationVisible = !state.translationVisible;
      render();
      break;
    case "record":
      void toggleRecording();
      break;
    case "play":
      togglePlayback();
      break;
    case "export":
      exportAnswers();
      break;
    case "clear":
      if (confirm("Delete ALL saved answers? This cannot be undone.")) {
        clearAnswers();
        render();
      }
      break;
    case "test-voice":
      speak("Hallo! Schön, dich kennenzulernen. Erzähl uns bitte ein bisschen über dich.", {
        voiceURI: state.settings.voiceURI,
        rate: state.settings.rate,
      });
      break;
  }
});

viewEl.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "rate") {
    updateSettings({ rate: Number(el.value) });
    document.querySelector("#rate-out")!.textContent = `${state.settings.rate.toFixed(2)}×`;
  }
});

viewEl.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement | HTMLSelectElement;
  if (el.id === "voice") updateSettings({ voiceURI: el.value || null });
  else if (el instanceof HTMLInputElement && el.type === "checkbox") {
    const key = el.id as "autoSpeak" | "listeningMode" | "showTranslation";
    updateSettings({ [key]: el.checked });
  }
});


function exportAnswers(): void {
  const data = loadAnswers().map((a) => ({
    question: questionById.get(a.questionId)?.de ?? a.questionId,
    answer: a.text,
    date: new Date(a.createdAt).toISOString(),
  }));
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `de-train-answers-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

// ---------- init ----------

getGermanVoices().then((voices) => {
  state.voices = voices;
  if (state.view === "settings") render();
});

render();
