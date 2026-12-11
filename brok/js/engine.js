// Rounds, tests and answer checking. No DOM here, so it can be unit tested.
import {
  KINDS, TOPICS, TOPIC_KINDS, TEST_PLAN, SHEET,
} from './topics.js';
import {
  parseFrac, parseNum, isSimplest, givenMarkup, best, fmtNum, fr, simp, gcd,
} from './frac.js';
import {
  shuffle, random, int, pick, chance,
} from './rng.js';

export const MASTERED = 80;

export const keyOf = (spec) => `${spec.kind}:${JSON.stringify(spec.p)}`;

export function buildQ(spec) {
  const k = KINDS[spec.kind];
  const q = k.build(spec.p);
  return {
    ...q,
    kind: spec.kind,
    topic: k.topic,
    label: k.label,
    input: k.input,
    spec: { kind: spec.kind, p: spec.p },
    p: spec.p,
    key: keyOf(spec),
    sheet: !!spec.sheet,
  };
}

// A new task of the same kind, avoiding keys in `avoid`.
export function fresh(kind, level, avoid = new Set()) {
  let spec = null;
  for (let i = 0; i < 15; i += 1) {
    spec = { kind, p: KINDS[kind].make(level) };
    if (!avoid.has(keyOf(spec))) return spec;
  }
  return spec;
}

export const levelFor = (score = 0) => (score < 40 ? 1 : score < 75 ? 2 : 3);

// Mastery score 0-100: a running average that rewards answers without help.
export function nextScore(score, correct, hinted) {
  const s = score || 0;
  if (correct && !hinted) return Math.min(100, Math.round((s + (100 - s) * 0.22) * 10) / 10);
  if (correct) return Math.min(100, Math.round((s + (100 - s) * 0.06) * 10) / 10);
  return Math.round(s * 0.7 * 10) / 10;
}

export const starsForScore = (score = 0) => (score >= 85 ? 3 : score >= 60 ? 2 : score >= 30 ? 1 : 0);

// Weaker topics come up more often.
function pickTopic(topics, scores, last) {
  const opts = topics.length > 1 ? topics.filter((t) => t !== last) : topics;
  const weights = opts.map((t) => 110 - Math.min(100, scores[t] || 0));
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < opts.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return opts[i];
  }
  return opts[opts.length - 1];
}

export function makeRound({
  topics, length = 12, scores = {}, recent = [],
}) {
  const avoid = new Set(recent);
  const bags = {};
  const out = [];
  const maxMc = Math.floor(length / 4);
  let mc = 0;
  let lastTopic = null;
  let lastKind = null;
  for (let i = 0; i < length; i += 1) {
    const t = pickTopic(topics, scores, lastTopic);
    let kind = null;
    for (let tries = 0; tries < 10 && !kind; tries += 1) {
      if (!bags[t] || !bags[t].length) bags[t] = shuffle(TOPIC_KINDS[t]);
      const k = bags[t].pop();
      const isMc = KINDS[k].input === 'mc';
      if ((isMc && (mc >= maxMc || KINDS[lastKind]?.input === 'mc')) || (k === lastKind && TOPIC_KINDS[t].length > 1)) continue;
      kind = k;
      if (isMc) mc += 1;
    }
    if (!kind) kind = TOPIC_KINDS[t].find((k) => KINDS[k].input !== 'mc');
    const spec = fresh(kind, levelFor(scores[t]), avoid);
    avoid.add(keyOf(spec));
    out.push(spec);
    lastTopic = t;
    lastKind = kind;
  }
  return out;
}

// Like the written test: two tasks per topic at the normal level, in topic order.
export function makeTest() {
  const avoid = new Set();
  return TOPICS.flatMap((t) => TEST_PLAN[t.id].map((k) => {
    const spec = fresh(k, 2, avoid);
    avoid.add(keyOf(spec));
    return spec;
  }));
}

export function sheetTasks(topics) {
  return SHEET.filter((s) => topics.includes(KINDS[s.kind].topic));
}

// The sheet tasks for the chosen topics, at most `max`, kept in sheet order.
export function makeSheet(topics, max = 14) {
  const all = sheetTasks(topics);
  if (all.length <= max) return all.slice();
  const keep = new Set(shuffle(all.map((_, i) => i)).slice(0, max));
  return all.filter((_, i) => keep.has(i));
}

// Each stored mistake comes back, followed later by a fresh task of the same kind.
export function makeMistakes(mistakes, scores = {}, max = 6) {
  const list = mistakes.slice(-max).reverse();
  const avoid = new Set(list.map((m) => m.key));
  const exact = list.map((m) => ({ kind: m.kind, p: m.p }));
  const similar = list.map((m) => fresh(m.kind, levelFor(scores[KINDS[m.kind].topic]), avoid));
  return [...shuffle(exact), ...shuffle(similar)];
}

export function similarOf(q, scores = {}) {
  return { ...fresh(q.kind, levelFor(scores[q.topic]), new Set([q.key])), repeat: true };
}

export function starsFor(correct, total) {
  const r = total ? correct / total : 0;
  if (r >= 0.9) return 3;
  if (r >= 0.7) return 2;
  if (r >= 0.5) return 1;
  return 0;
}

// ---------- checking ----------
// Result: { ok: true|false|null, hint, issue, note, given }
// ok null = could not read the answer, ask again. issue = right value, wrong form.

function checkFrac(ans, raw) {
  const g = parseFrac(raw);
  if (!g.ok) return { ok: null, hint: g.hint };
  const v = ans.value;
  const eq = g.n * v.d === v.n * g.d;
  const given = givenMarkup(g);
  const res = (ok, extra = {}) => ({ ok, given, ...extra });
  if (!eq) return res(false);
  switch (ans.form) {
    case 'simplest':
      if (g.intOnly || isSimplest(g.fn, g.fd)) return res(true);
      return res(false, { issue: `Riktig verdi, men ${given} kan forkortes mer.` });
    case 'exact':
      if (!g.hasWhole && g.fn === v.n && g.fd === v.d) return res(true);
      return res(false, { issue: `Brøken er like stor, men oppgaven ber deg ${ans.how}.` });
    case 'den':
      if (!g.hasWhole && g.fd === ans.den) return res(true);
      return res(false, { issue: `Riktig verdi, men nevneren skal være ${ans.den}.` });
    case 'improper':
      if (!g.hasWhole) return res(true);
      return res(false, { issue: 'Riktig verdi! Men skriv det som uekte brøk, uten hele tall foran.' });
    case 'mixed':
      if (v.n < v.d || g.intOnly || (g.hasWhole && g.fn < g.fd)) {
        return res(true, { note: given !== best(v.n, v.d) ? `Det kan også skrives ${best(v.n, v.d)}.` : '' });
      }
      return res(false, { issue: 'Riktig verdi! Men skriv det som blandet tall: hele tall foran og en vanlig brøk bak.' });
    default: {
      const b = best(v.n, v.d);
      return res(true, { note: given !== b ? `Det kan også skrives ${b}.` : '' });
    }
  }
}

function checkNum(ans, raw) {
  const x = parseNum(raw.x);
  if (x === null) {
    if (/\//.test(raw.x || '')) return { ok: null, hint: 'Skriv svaret som et tall, ikke som brøk. For eksempel 7,5.' };
    return { ok: null, hint: String(raw.x || '').trim() ? 'Skriv bare tall. Bruk komma for desimaler, for eksempel 0,75.' : 'Skriv svaret ditt først.' };
  }
  const given = fmtNum(x);
  if (ans.multiple) {
    const ok = Number.isInteger(x) && x > 0 && ans.multiple.every((m) => x % m === 0);
    return { ok, given, note: ok && x !== ans.value ? `Det går fint. ${ans.value} er den minste, og da blir tallene enklest.` : '' };
  }
  return { ok: Math.abs(x - ans.value) < 1e-9, given };
}

function checkShade(ans, raw, parts) {
  const k = raw.shaded;
  if (!k) return { ok: null, hint: 'Trykk på delene i figuren for å fargelegge dem.' };
  return { ok: k * ans.value.d === ans.value.n * parts, given: `${k} av ${parts} deler` };
}

export function checkAnswer(q, raw) {
  switch (q.answer.type) {
    case 'frac': return checkFrac(q.answer, raw);
    case 'num': return checkNum(q.answer, raw);
    case 'shade': return checkShade(q.answer, raw, q.figure.parts);
    case 'mc': return { ok: !!raw.correct, given: raw.label || '' };
    default: return { ok: false };
  }
}

// Raw input that answers q correctly. Used by tests and the smoke test.
export function solve(q) {
  const a = q.answer;
  if (a.type === 'num') return { x: fmtNum(a.value) };
  if (a.type === 'shade') return { shaded: (a.value.n * q.figure.parts) / a.value.d };
  if (a.type === 'mc') return { correct: true };
  const { n, d } = a.value;
  if (a.form === 'exact' || a.form === 'den') return { n: String(n), d: String(d) };
  if (a.form === 'improper') return { n: String(n), d: String(d) };
  const b = best(n, d);
  const m = b.match(/^\[(\d+) (\d+)\/(\d+)\]$/);
  if (m) return { w: m[1], n: m[2], d: m[3] };
  const f = b.match(/^\[(\d+)\/(\d+)\]$/);
  if (f) return { n: f[1], d: f[2] };
  return { w: b };
}

// ---------- Brøkjakt: true or false statements ----------

function coprime(maxD) {
  for (;;) {
    const d = int(2, maxD);
    const n = int(1, d - 1);
    if (gcd(n, d) === 1) return { n, d };
  }
}

// Each statement comes with the correct version, shown after a wrong answer.
export function statement() {
  const right = chance(0.5);
  switch (pick(['eq', 'add', 'mix', 'cmp', 'of', 'simp'])) {
    case 'eq': {
      const { n, d } = coprime(8);
      const k = int(2, 4);
      const good = `${fr(n, d)} = ${fr(n * k, d * k)}`;
      return { text: right ? good : `${fr(n, d)} = ${fr(n + k, d + k)}`, right, fix: good };
    }
    case 'add': {
      const d = int(3, 10);
      const a = int(1, d - 1);
      const b = int(1, d - 1);
      const good = `${fr(a, d)} + ${fr(b, d)} = ${fr(a + b, d)}`;
      return { text: right ? good : `${fr(a, d)} + ${fr(b, d)} = ${fr(a + b, d + d)}`, right, fix: good };
    }
    case 'mix': {
      const d = int(2, 8);
      const n = int(1, d - 1);
      const w = int(1, 4);
      const good = `[${w} ${n}/${d}] = ${fr(w * d + n, d)}`;
      return { text: right ? good : `[${w} ${n}/${d}] = ${fr(w + n, d)}`, right, fix: good };
    }
    case 'cmp': {
      let a;
      let b;
      do { a = coprime(9); b = coprime(9); } while (a.n * b.d === b.n * a.d);
      const bigger = a.n * b.d > b.n * a.d;
      const good = `${fr(a.n, a.d)} ${bigger ? '>' : '<'} ${fr(b.n, b.d)}`;
      return { text: right ? good : `${fr(a.n, a.d)} ${bigger ? '<' : '>'} ${fr(b.n, b.d)}`, right, fix: good };
    }
    case 'of': {
      const d = pick([2, 3, 4, 5, 10]);
      const m = int(2, 9);
      const n = int(1, d - 1);
      const good = `${fr(n, d)} av ${d * m} = ${n * m}`;
      return { text: right ? good : `${fr(n, d)} av ${d * m} = ${n * m + pick([-1, 1, m])}`, right, fix: good };
    }
    default: {
      const { n, d } = coprime(9);
      const k = int(2, 5);
      const good = `${fr(n * k, d * k)} = ${fr(n, d)}`;
      const s = simp(n * k, d * k + k);
      const wrong = s.n * d === n * s.d ? fr(n, d + 1) : fr(s.n, s.d);
      return { text: right ? good : `${fr(n * k, d * k)} = ${wrong}`, right, fix: good };
    }
  }
}
