// Progress saved locally on the device. Nothing leaves the phone.
import { TOPICS, KINDS, topicById } from './topics.js';
import { nextScore, MASTERED } from './engine.js';

const KEY = 'brokmester:v1';
const RECENT_MAX = 150;
const MISTAKES_MAX = 30;

const DEFAULTS = {
  v: 1,
  xp: 0,
  topicStats: {},
  mistakes: [],
  badges: [],
  bestStreak: 0,
  totals: {
    answered: 0, correct: 0, typedCorrect: 0, shadeCorrect: 0, perfect: 0, rounds: 0,
    tests: 0, testBest: 0, testPerfect: 0, mistakeRounds: 0, sheetRounds: 0, sheetBest: 0,
    arcadePlays: 0, fixed: 0,
  },
  days: { count: 0, last: null, best: 0 },
  arcade: {},
  recent: [],
  flags: {},
  active: 'alle',
  style: { theme: 'natt' },
  settings: { sound: true, vibrate: true },
};

const clone = (o) => JSON.parse(JSON.stringify(o));

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return clone(DEFAULTS);
    const data = JSON.parse(raw);
    return {
      ...clone(DEFAULTS),
      ...data,
      totals: { ...DEFAULTS.totals, ...data.totals },
      days: { ...DEFAULTS.days, ...data.days },
      style: { ...DEFAULTS.style, ...data.style },
      settings: { ...DEFAULTS.settings, ...data.settings },
      flags: { ...data.flags },
      arcade: { ...data.arcade },
      topicStats: { ...data.topicStats },
      mistakes: Array.isArray(data.mistakes) ? data.mistakes : [],
      recent: Array.isArray(data.recent) ? data.recent : [],
    };
  } catch {
    return clone(DEFAULTS);
  }
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage: the game still works, it just forgets.
  }
}

// Starting over keeps settings and the chosen topic.
export function reset() {
  const fresh = clone(DEFAULTS);
  fresh.settings = { ...state.settings };
  fresh.active = state.active;
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  save();
}

// ---------- topics ----------

export const ALL = { id: 'alle', title: 'Alt til prøven', icon: '🎯', sub: 'Bland alle temaene' };

export function activeTopic() {
  return topicById(state.active) || ALL;
}

export const activeTopics = () => (topicById(state.active) ? [state.active] : TOPICS.map((t) => t.id));

export const scoreOf = (id) => state.topicStats[id]?.score || 0;
export const scores = () => Object.fromEntries(TOPICS.map((t) => [t.id, scoreOf(t.id)]));
export const masteredCount = () => TOPICS.filter((t) => scoreOf(t.id) >= MASTERED).length;

// Average mastery over the given topics, 0-100.
export function progressOf(ids) {
  if (!ids.length) return 0;
  return Math.round(ids.reduce((s, id) => s + Math.min(scoreOf(id), 100), 0) / ids.length);
}

// ---------- ranks and days ----------

export const RANKS = [
  { xp: 0, title: 'Brøkbegynner' },
  { xp: 150, title: 'Pizzadeler' },
  { xp: 450, title: 'Tellertemmer' },
  { xp: 900, title: 'Nevnerninja' },
  { xp: 1600, title: 'Forkortingsfyrste' },
  { xp: 2600, title: 'Brøkmester' },
  { xp: 4000, title: 'Legende' },
];

export function rankFor(xp) {
  let idx = 0;
  RANKS.forEach((r, i) => { if (xp >= r.xp) idx = i; });
  const cur = RANKS[idx];
  const next = RANKS[idx + 1] || null;
  return { ...cur, index: idx, next, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function markPlayedToday(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 21 || hour < 4) state.flags.nightOwl = true;
  if (hour >= 5 && hour < 8) state.flags.earlyBird = true;
  const today = todayKey(now);
  if (state.days.last === today) return;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  state.days.count = state.days.last === todayKey(y) ? state.days.count + 1 : 1;
  state.days.best = Math.max(state.days.best, state.days.count);
  state.days.last = today;
}

// ---------- answers ----------

export function recordAnswer(q, correct, { hinted = false } = {}) {
  const t = state.topicStats[q.topic] || { seen: 0, correct: 0, score: 0 };
  t.seen += 1;
  if (correct) t.correct += 1;
  t.score = nextScore(t.score, correct, hinted);
  state.topicStats[q.topic] = t;
  state.totals.answered += 1;

  // Wrong answers are kept so they come back in "Mine feil". A right answer without help clears them.
  const i = state.mistakes.findIndex((m) => m.key === q.key);
  if (!correct) {
    if (i >= 0) state.mistakes.splice(i, 1);
    state.mistakes.push({ kind: q.kind, p: q.p, key: q.key });
    state.mistakes = state.mistakes.slice(-MISTAKES_MAX);
  } else if (correct && !hinted && i >= 0) {
    state.mistakes.splice(i, 1);
    state.totals.fixed += 1;
  }

  if (!correct) return;
  state.totals.correct += 1;
  if (q.input === 'frac' || q.input === 'mixed' || q.input === 'num') state.totals.typedCorrect += 1;
  if (q.input === 'shade') state.totals.shadeCorrect += 1;
}

export function rememberQuestions(keys) {
  state.recent = [...state.recent.filter((k) => !keys.includes(k)), ...keys].slice(-RECENT_MAX);
}

export function recordArcade(id, score) {
  const a = state.arcade[id] || { best: 0, plays: 0 };
  a.plays += 1;
  const record = score > a.best;
  if (record) a.best = score;
  state.arcade[id] = a;
  state.totals.arcadePlays += 1;
  return record;
}

// Stored mistakes in the chosen topics. Unknown kinds (from an older version) are ignored.
export const mistakesFor = (topics) => state.mistakes.filter((m) => KINDS[m.kind] && topics.includes(KINDS[m.kind].topic));
