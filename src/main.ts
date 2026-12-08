import "./style.css";
import { CATEGORIES, QUESTIONS, type CategoryId, type Question } from "./questions";
import {
  addAnswer,
  clearAnswers,
  deleteAnswer,
  loadAnswers,
  loadSettings,
  saveSettings,
  type Settings,
} from "./storage";
import {
  getGermanVoices,
  recognitionSupported,
  speak,
  startDictation,
  stopSpeaking,
  ttsSupported,
  type Dictation,
} from "./speech";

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
  dictation: null as Dictation | null,
  draft: "",
  justSaved: false,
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

function stopDictation(): void {
  state.dictation?.stop();
  state.dictation = null;
}

function nextQuestion(): void {
  stopDictation();
  stopSpeaking();
  if (state.deck.length === 0) rebuildDeck();
  const id = state.deck.shift();
  state.current = id ? (questionById.get(id) ?? null) : null;
  state.revealed = false;
  state.translationVisible = state.settings.showTranslation;
  state.draft = "";
  state.justSaved = false;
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

function saveCurrentAnswer(): void {
  const text = state.draft.trim();
  if (!state.current || !text) return;
  stopDictation();
  addAnswer(state.current.id, text);
  state.draft = "";
  state.justSaved = true;
  state.revealed = true;
  render();
}

function toggleDictation(): void {
  if (state.dictation) {
    stopDictation();
    render();
    return;
  }
  stopSpeaking();
  state.speaking = false;
  const base = state.draft.trim();
  const textarea = () => document.querySelector<HTMLTextAreaElement>("#answer");
  state.dictation = startDictation({
    onText: (finalText, interim) => {
      state.draft = [base, finalText].filter(Boolean).join(" ");
      const ta = textarea();
      if (ta) ta.value = [state.draft, interim].filter(Boolean).join(" ");
      updateSaveButton();
    },
    onEnd: () => {
      state.dictation = null;
      render();
    },
    onError: (err) => {
      state.dictation = null;
      if (err === "not-allowed" || err === "service-not-allowed") {
        alert("Microphone access was denied. Allow it in your browser settings to dictate answers.");
      }
      render();
    },
  });
  render();
}

function updateSaveButton(): void {
  const btn = document.querySelector<HTMLButtonElement>("#save");
  if (btn) btn.disabled = state.draft.trim() === "";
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
        out loud or in writing, just like in a real interview call.</p>
        <ul>
          <li>🔊 Questions are read aloud with your browser's German voice.</li>
          <li>✍️ Type your answer${recognitionSupported ? " or 🎤 dictate it" : ""} and save it.</li>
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
  const previous = loadAnswers()
    .filter((a) => a.questionId === q.id)
    .sort((a, b) => b.createdAt - a.createdAt);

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
      <label for="answer"><strong>Deine Antwort</strong></label>
      <textarea id="answer" lang="de" spellcheck="true" rows="5"
        placeholder="Schreib deine Antwort auf Deutsch…">${esc(state.draft)}</textarea>
      <div class="actions">
        ${
          recognitionSupported
            ? `<button id="dictate" class="${state.dictation ? "recording" : ""}">${state.dictation ? "⏺ Listening… stop" : "🎤 Dictate"}</button>`
            : ""
        }
        <button class="primary" id="save" ${state.draft.trim() ? "" : "disabled"}>Save answer</button>
        <span class="hint">Ctrl + Enter to save</span>
      </div>
      ${state.justSaved ? `<p class="saved">✅ Saved! Press <em>Nächste Frage</em> to continue.</p>` : ""}
      ${
        previous.length
          ? `<details class="previous" ${state.justSaved ? "open" : ""}>
               <summary>Your previous answers (${previous.length})</summary>
               <ul>${previous
                 .map((a) => `<li><time>${formatDate(a.createdAt)}</time><p lang="de">${esc(a.text)}</p></li>`)
                 .join("")}</ul>
             </details>`
          : ""
      }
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
  stopDictation();
  stopSpeaking();
  state.speaking = false;
  state.view = btn.dataset.view as View;
  state.justSaved = false;
  render();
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
    case "dictate":
      toggleDictation();
      break;
    case "save":
      saveCurrentAnswer();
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
  if (el.id === "answer") {
    state.draft = el.value;
    if (state.justSaved) {
      state.justSaved = false;
      document.querySelector(".saved")?.remove();
    }
    updateSaveButton();
  } else if (el.id === "rate") {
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

viewEl.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).id === "answer" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    saveCurrentAnswer();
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
