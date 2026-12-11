// Topics and task kinds. Every kind has make(level) -> params and build(params) -> question.
// Params are plain data, so a task can be stored (mistakes, sheet tasks) and rebuilt later.
import {
  int, pick, chance, shuffle,
} from './rng.js';
import {
  gcd, lcm, simp, fr, mixed, best, forms, mixedForms, fmtNum,
} from './frac.js';
import { shapesFor } from './figure.js';

export const TOPICS = [
  { id: 'figur', title: 'Brøk og figurer', icon: '🍕', sub: 'Fargelegg og les av brøker' },
  { id: 'lik', title: 'Lik nevner', icon: '➕', sub: 'Pluss og minus når nevnerne er like' },
  { id: 'forkort', title: 'Forkorte', icon: '✂️', sub: 'Del teller og nevner med samme tall' },
  { id: 'utvid', title: 'Utvide', icon: '🔍', sub: 'Gang teller og nevner med samme tall' },
  { id: 'ulik', title: 'Ulik nevner', icon: '🔀', sub: 'Finn fellesnevner, så regn' },
  { id: 'uekte', title: 'Blandet tall og uekte brøk', icon: '🔁', sub: 'Gjør om begge veier' },
  { id: 'blandet', title: 'Regn med blandede tall', icon: '🧮', sub: 'Hele for seg, brøker for seg' },
  { id: 'hverdag', title: 'Brøk i hverdagen', icon: '🥤', sub: 'Liter, kilo, timer og desimaltall' },
];

export const topicById = (id) => TOPICS.find((t) => t.id === id) || null;

export const KINDS = {};
const kind = (id, def) => { KINDS[id] = { id, ...def }; };

const MINUS = '−';
const coprimeFrac = (minD, maxD) => {
  for (;;) {
    const d = int(minD, maxD);
    const n = int(1, d - 1);
    if (gcd(n, d) === 1) return { n, d };
  }
};

// Explain how to tidy up an answer: improper -> mixed, then reduce.
function tidy(n, d) {
  const out = [];
  if (n >= d) {
    const w = Math.floor(n / d);
    const r = n % d;
    out.push(r === 0
      ? `${fr(n, d)} er ${w} ${w === 1 ? 'hel' : 'hele'}, fordi ${n} : ${d} = ${w}.`
      : `${fr(n, d)} er mer enn 1 hel. ${n} : ${d} = ${w} med ${r} i rest, altså ${mixed(n, d)}.`);
    if (r && gcd(r, d) > 1) {
      const g = gcd(r, d);
      out.push(`Brøkdelen kan forkortes med ${g}: [${r}:${g}/${d}:${g}] = ${fr(r / g, d / g)}. Svaret blir ${best(n, d)}.`);
    }
  } else if (n > 0 && gcd(n, d) > 1) {
    const g = gcd(n, d);
    out.push(`Forkort med ${g}: [${n}:${g}/${d}:${g}] = ${fr(n / g, d / g)}.`);
  }
  return out;
}

const answerLine = (n, d) => forms(n, d).join(' = ');

// ---------- Brøk og figurer ----------

const FIG_D = { 1: [2, 3, 4, 5, 6, 8], 2: [3, 4, 5, 6, 8, 10], 3: [4, 5, 6, 8, 10, 12] };

kind('fig_shade', {
  topic: 'figur', label: 'Fargelegg', input: 'shade',
  make(L) {
    const d = pick(FIG_D[L]);
    const n = int(1, d - 1);
    const mults = [2, 3].filter((m) => d * m <= 12);
    const m = L >= 2 && mults.length && chance(0.5) ? pick(mults) : 1;
    const parts = d * m;
    return { n, d, parts, shape: pick(shapesFor(parts)) };
  },
  build({ n, d, parts, shape }) {
    const m = parts / d;
    const k = n * m;
    return {
      prompt: `Fargelegg ${fr(n, d)} av figuren.`,
      note: m > 1 ? `Figuren har ${parts} deler, ikke ${d}. Hvor mange må du fargelegge?` : 'Trykk på delene for å fargelegge dem.',
      figure: { shape, parts, shaded: [] },
      answer: { type: 'shade', value: { n, d } },
      answerText: `${k} av ${parts} deler`,
      hint: m > 1 ? `${fr(n, d)} = ${fr(k, parts)}. Du skal fargelegge ${k} deler.` : `Nevneren ${d} er antall deler. Fargelegg ${n} av dem.`,
      steps: m > 1
        ? [`Figuren har ${parts} like deler, ikke ${d}.`, `Utvid brøken med ${m}: [${n}·${m}/${d}·${m}] = ${fr(k, parts)}.`, `Fargelegg ${k} av de ${parts} delene.`]
        : [`Nevneren ${d} forteller at figuren er delt i ${d} like deler.`, `Telleren ${n} forteller hvor mange deler som skal fargelegges.`],
    };
  },
});

kind('fig_read', {
  topic: 'figur', label: 'Les av figuren', input: 'frac',
  make(L) {
    const parts = pick(FIG_D[L]);
    const k = int(1, parts - 1);
    const shaded = L === 1 ? [...Array(k).keys()] : shuffle([...Array(parts).keys()]).slice(0, k).sort((a, b) => a - b);
    return { k, parts, shape: pick(shapesFor(parts)), shaded };
  },
  build({ k, parts, shape, shaded }) {
    const s = simp(k, parts);
    return {
      prompt: 'Hvilken brøk viser figuren?',
      figure: { shape, parts, shaded },
      answer: { type: 'frac', value: { n: k, d: parts }, form: 'any' },
      answerText: s.d === parts ? fr(k, parts) : `${fr(k, parts)} = ${fr(s.n, s.d)}`,
      hint: 'Tell alle delene først. Det tallet skal under streken.',
      steps: [
        `Figuren er delt i ${parts} like deler. Det er nevneren, tallet under streken.`,
        `${k} ${k === 1 ? 'del er' : 'deler er'} fargelagt. Det er telleren, tallet over streken.`,
        `Svaret er ${fr(k, parts)}${s.d === parts ? '' : `. Det kan forkortes til ${fr(s.n, s.d)}`}.`,
      ],
    };
  },
});

kind('fig_mc', {
  topic: 'figur', label: 'Velg figuren', input: 'mc',
  make(L) {
    const d = pick(FIG_D[L].filter((x) => x <= 10));
    const n = int(1, d - 1);
    const cands = [
      { k: d - n, parts: d }, { k: n, parts: d + 1 }, { k: n, parts: d - 1 },
      { k: n + 1, parts: d }, { k: n - 1, parts: d }, { k: n, parts: d + 2 }, { k: Math.max(1, d - n - 1), parts: d },
    ].filter((c) => c.k >= 1 && c.k < c.parts && c.parts >= 2 && c.k * d !== n * c.parts);
    const seen = new Set();
    const wrong = shuffle(cands).filter((c) => {
      const key = `${simp(c.k, c.parts).n}/${simp(c.k, c.parts).d}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 3);
    const opts = shuffle([{ k: n, parts: d }, ...wrong]);
    return { n, d, shape: pick(['pie', 'bar']), opts };
  },
  build({ n, d, shape, opts }) {
    return {
      prompt: `Hvilken figur viser ${fr(n, d)}?`,
      options: opts.map((o) => ({
        fig: { shape, parts: o.parts, shaded: [...Array(o.k).keys()] },
        aria: `${o.k} av ${o.parts} deler fargelagt`,
        correct: o.k * d === n * o.parts,
      })),
      answer: { type: 'mc' },
      answerText: `figuren med ${n} av ${d} deler fargelagt`,
      hint: `Se etter figuren som er delt i ${d} deler.`,
      steps: [`${fr(n, d)} betyr at hele figuren er delt i ${d} like deler, og at ${n} av dem er fargelagt.`],
    };
  },
});

// ---------- Lik nevner ----------

function likMake(L, sub) {
  let d;
  if (L === 1) d = int(3, 10);
  else if (L === 2) d = int(4, 12);
  else d = pick([12, 15, 16, 18, 20, 24, 25, 30, 50, 100]);
  let a;
  let b;
  if (sub) {
    a = int(2, d - 1);
    b = int(1, a - 1);
  } else if (L === 1) {
    a = int(1, d - 2);
    b = int(1, d - 1 - a);
  } else {
    a = int(1, d - 1);
    b = int(1, d - 1);
  }
  return { a, b, d };
}

function likBuild({ a, b, d }, sub) {
  const s = sub ? a - b : a + b;
  const op = sub ? MINUS : '+';
  return {
    expr: `${fr(a, d)} ${op} ${fr(b, d)} = ?`,
    prompt: 'Regn ut.',
    answer: { type: 'frac', value: { n: s, d }, form: 'any' },
    answerText: answerLine(s, d),
    hint: `Nevnerne er like. ${sub ? 'Trekk fra' : 'Legg sammen'} tellerne, og behold nevneren ${d}.`,
    steps: [
      `Nevnerne er like (${d}). Da regner du bare med tellerne: ${a} ${op} ${b} = ${s}.`,
      `Nevneren blir den samme: ${fr(s, d)}.`,
      ...tidy(s, d),
    ],
  };
}

kind('lik_add', {
  topic: 'lik', label: 'Pluss', input: 'mixed',
  make: (L) => likMake(L, false),
  build: (p) => likBuild(p, false),
});

kind('lik_sub', {
  topic: 'lik', label: 'Minus', input: 'mixed',
  make: (L) => likMake(L, true),
  build: (p) => likBuild(p, true),
});

// ---------- Forkorte ----------

function fkMake(L) {
  const base = coprimeFrac(2, L === 1 ? 6 : L === 2 ? 8 : 10);
  const k = int(2, L === 1 ? 3 : L === 2 ? 5 : 10);
  return { n: base.n * k, d: base.d * k };
}

const smallestCommonPrime = (n, d) => [2, 3, 5, 7, 11, 13].find((p) => n % p === 0 && d % p === 0) || gcd(n, d);

function fkSteps(n, d) {
  const g = gcd(n, d);
  const s = simp(n, d);
  const steps = [];
  const p = smallestCommonPrime(n, d);
  if (p === g) {
    steps.push(`Finn et tall som går opp i både ${n} og ${d}: ${g}.`);
    steps.push(`Del teller og nevner med ${g}: [${n}:${g}/${d}:${g}] = ${fr(s.n, s.d)}.`);
  } else {
    let cn = n;
    let cd = d;
    const chain = [];
    while (gcd(cn, cd) > 1) {
      const q = smallestCommonPrime(cn, cd);
      chain.push(`[${cn}:${q}/${cd}:${q}] = ${fr(cn / q, cd / q)}`);
      cn /= q;
      cd /= q;
    }
    steps.push('Du kan forkorte i flere steg:');
    chain.forEach((c) => steps.push(c));
    steps.push(`Raskere: ${g} går opp i begge, så du kan dele med ${g} med en gang.`);
  }
  steps.push(`${fr(s.n, s.d)} kan ikke forkortes mer. Bare 1 går opp i både ${s.n} og ${s.d}.`);
  return steps;
}

kind('fk_simplest', {
  topic: 'forkort', label: 'Forkort', input: 'frac',
  make: fkMake,
  build({ n, d }) {
    const s = simp(n, d);
    return {
      prompt: 'Forkort brøken så langt det går.',
      expr: `${fr(n, d)} = ?`,
      answer: { type: 'frac', value: { n: s.n, d: s.d }, form: 'simplest' },
      answerText: fr(s.n, s.d),
      hint: `Hvilket tall går opp i både ${n} og ${d}? Prøv ${smallestCommonPrime(n, d)}.`,
      steps: fkSteps(n, d),
    };
  },
});

kind('fk_by', {
  topic: 'forkort', label: 'Del med', input: 'frac',
  make(L) {
    const p = fkMake(L);
    const g = gcd(p.n, p.d);
    const divs = [];
    for (let i = 2; i <= g; i += 1) if (g % i === 0) divs.push(i);
    return { ...p, k: L === 1 ? g : pick(divs) };
  },
  build({ n, d, k }) {
    return {
      prompt: `Forkort brøken ved å dele med ${k}.`,
      expr: `[${n}:${k}/${d}:${k}] = ?`,
      answer: { type: 'frac', value: { n: n / k, d: d / k }, form: 'exact', how: `dele teller og nevner med ${k}` },
      answerText: fr(n / k, d / k),
      hint: `Regn ${n} : ${k} og ${d} : ${k}.`,
      steps: [
        `Del telleren med ${k}: ${n} : ${k} = ${n / k}.`,
        `Del nevneren med ${k}: ${d} : ${k} = ${d / k}.`,
        `${fr(n, d)} = ${fr(n / k, d / k)}. Brøken er like stor, men med færre og større biter.`,
      ],
    };
  },
});

function eqOptions(correct, wrongs) {
  const seen = new Set([correct.n / correct.d]);
  const out = [];
  for (const w of shuffle(wrongs)) {
    const v = w.n / w.d;
    if (w.n > 0 && w.d > 0 && !seen.has(v)) {
      seen.add(v);
      out.push(w);
    }
    if (out.length === 3) break;
  }
  return shuffle([correct, ...out]);
}

kind('fk_mc', {
  topic: 'forkort', label: 'Velg riktig', input: 'mc',
  make(L) {
    const p = fkMake(L);
    const s = simp(p.n, p.d);
    const opts = eqOptions(s, [
      { n: s.n, d: p.d }, { n: p.n, d: s.d }, { n: s.n + 1, d: s.d }, { n: s.n, d: s.d + 1 },
      { n: p.n - 1, d: p.d - 1 }, { n: Math.max(1, p.n - s.n), d: p.d - s.d },
    ]);
    return { ...p, opts };
  },
  build({ n, d, opts }) {
    const s = simp(n, d);
    return {
      prompt: `Hvilken brøk er like stor som ${fr(n, d)}?`,
      options: opts.map((o) => ({ label: fr(o.n, o.d), correct: o.n * d === n * o.d })),
      answer: { type: 'mc' },
      answerText: fr(s.n, s.d),
      hint: `Forkort ${fr(n, d)} først.`,
      steps: fkSteps(n, d),
    };
  },
});

// ---------- Utvide ----------

function utMake(L) {
  const d = int(2, L === 1 ? 6 : 10);
  const n = int(1, d - 1);
  return { n, d, k: int(2, L === 1 ? 5 : L === 2 ? 6 : 10) };
}

kind('ut_by', {
  topic: 'utvid', label: 'Utvid', input: 'frac',
  make: utMake,
  build({ n, d, k }) {
    return {
      prompt: `Utvid brøken med ${k}.`,
      expr: `${fr(n, d)} = ?`,
      answer: { type: 'frac', value: { n: n * k, d: d * k }, form: 'exact', how: `gange teller og nevner med ${k}` },
      answerText: fr(n * k, d * k),
      hint: `Gang telleren med ${k} og nevneren med ${k}.`,
      steps: [
        `Gang både telleren og nevneren med ${k}: [${n}·${k}/${d}·${k}] = ${fr(n * k, d * k)}.`,
        'Brøken er like stor som før. Den er bare delt i flere og mindre biter.',
      ],
    };
  },
});

kind('ut_to', {
  topic: 'utvid', label: 'Ny nevner', input: 'frac',
  make: utMake,
  build({ n, d, k }) {
    const D = d * k;
    return {
      prompt: `Skriv brøken med nevner ${D}.`,
      expr: `${fr(n, d)} = [?/${D}]`,
      fixedDen: D,
      answer: { type: 'frac', value: { n: n * k, d: D }, form: 'den', den: D },
      answerText: fr(n * k, D),
      hint: `${d} · ? = ${D}. Gang telleren med det samme tallet.`,
      steps: [
        `Hva må ${d} ganges med for å bli ${D}? ${D} : ${d} = ${k}.`,
        `Gang telleren med det samme: ${n} · ${k} = ${n * k}.`,
        `${fr(n, d)} = ${fr(n * k, D)}.`,
      ],
    };
  },
});

kind('ut_mc', {
  topic: 'utvid', label: 'Velg riktig', input: 'mc',
  make(L) {
    const p = utMake(L);
    const opts = eqOptions({ n: p.n * p.k, d: p.d * p.k }, [
      { n: p.n + p.k, d: p.d + p.k }, { n: p.n * p.k, d: p.d }, { n: p.n, d: p.d * p.k },
      { n: p.n * p.k, d: p.d * (p.k + 1) }, { n: p.n * p.k + 1, d: p.d * p.k },
    ]);
    return { ...p, opts };
  },
  build({ n, d, k, opts }) {
    return {
      prompt: `Hvilken brøk er ${fr(n, d)} utvidet med ${k}?`,
      options: opts.map((o) => ({ label: fr(o.n, o.d), correct: o.n === n * k && o.d === d * k })),
      answer: { type: 'mc' },
      answerText: fr(n * k, d * k),
      hint: `Både telleren og nevneren skal ganges med ${k}.`,
      steps: [`[${n}·${k}/${d}·${k}] = ${fr(n * k, d * k)}. Begge ganges med ${k}, ikke plusses.`],
    };
  },
});

// ---------- Ulik nevner ----------

function ulMake(L, sub) {
  let d1;
  let d2;
  if (L === 3) {
    const ds = [2, 3, 4, 5, 6, 8, 9, 10, 12];
    for (;;) {
      d1 = pick(ds);
      d2 = pick(ds);
      const D = lcm(d1, d2);
      if (d1 !== d2 && D <= 30 && D !== Math.max(d1, d2)) break;
    }
  } else {
    for (;;) {
      d1 = int(2, L === 1 ? 5 : 6);
      d2 = d1 * int(2, L === 1 ? 3 : 4);
      if (d2 <= (L === 1 ? 12 : 24)) break;
    }
    if (chance(0.5)) [d1, d2] = [d2, d1];
  }
  for (;;) {
    let a = int(1, d1 - 1);
    let b = int(1, d2 - 1);
    let x1 = d1;
    let x2 = d2;
    if (sub && a * x2 < b * x1) [a, b, x1, x2] = [b, a, x2, x1];
    if (!sub || a * x2 !== b * x1) return { a, d1: x1, b, d2: x2 };
  }
}

function convStep(a, d, D) {
  if (d === D) return null;
  const k = D / d;
  return `${fr(a, d)} = [${a}·${k}/${d}·${k}] = ${fr(a * k, D)}.`;
}

function commonSteps(d1, d2) {
  const D = lcm(d1, d2);
  const big = Math.max(d1, d2);
  const small = Math.min(d1, d2);
  if (D === big) return [`${small} går opp i ${big} (${big} : ${small} = ${big / small}). Fellesnevneren kan være ${D}.`];
  const row = [];
  for (let x = big; x <= D; x += big) row.push(x);
  return [`Gangetabellen til ${big}: ${row.join(', ')}. Det første tallet som ${small} også går opp i, er ${D}. Det er fellesnevneren.`];
}

function ulBuild({ a, d1, b, d2 }, sub) {
  const D = lcm(d1, d2);
  const A = a * (D / d1);
  const B = b * (D / d2);
  const S = sub ? A - B : A + B;
  const op = sub ? MINUS : '+';
  return {
    prompt: 'Regn ut. Gjør nevnerne like først.',
    expr: `${fr(a, d1)} ${op} ${fr(b, d2)} = ?`,
    answer: { type: 'frac', value: { n: S, d: D }, form: 'any' },
    answerText: answerLine(S, D),
    hint: `Gjør nevnerne like først. Fellesnevneren er ${D}.`,
    steps: [
      `Nevnerne er ulike (${d1} og ${d2}). ${commonSteps(d1, d2)[0]}`,
      convStep(a, d1, D),
      convStep(b, d2, D),
      `${fr(A, D)} ${op} ${fr(B, D)} = ${fr(S, D)}.`,
      ...tidy(S, D),
    ].filter(Boolean),
  };
}

kind('ul_add', {
  topic: 'ulik', label: 'Pluss', input: 'mixed',
  make: (L) => ulMake(L, false),
  build: (p) => ulBuild(p, false),
});

kind('ul_sub', {
  topic: 'ulik', label: 'Minus', input: 'mixed',
  make: (L) => ulMake(L, true),
  build: (p) => ulBuild(p, true),
});

kind('ul_common', {
  topic: 'ulik', label: 'Fellesnevner', input: 'num',
  make: (L) => ulMake(L, false),
  build({ a, d1, b, d2 }) {
    const D = lcm(d1, d2);
    return {
      prompt: `Finn en fellesnevner for ${fr(a, d1)} og ${fr(b, d2)}.`,
      note: 'Et tall som begge nevnerne går opp i.',
      answer: { type: 'num', value: D, multiple: [d1, d2] },
      answerText: String(D),
      hint: `Hvilket tall kan både ${d1} og ${d2} gå opp i? Prøv gangetabellen til ${Math.max(d1, d2)}.`,
      steps: commonSteps(d1, d2),
    };
  },
});

kind('ul_convert', {
  topic: 'ulik', label: 'Gjør om', input: 'frac',
  make: (L) => ulMake(L, false),
  build({ a, d1, b, d2 }) {
    const D = lcm(d1, d2);
    const [n, d] = d1 !== D ? [a, d1] : [b, d2];
    const k = D / d;
    return {
      prompt: `Fellesnevneren for ${fr(a, d1)} og ${fr(b, d2)} er ${D}. Skriv ${fr(n, d)} med nevner ${D}.`,
      expr: `${fr(n, d)} = [?/${D}]`,
      fixedDen: D,
      answer: { type: 'frac', value: { n: n * k, d: D }, form: 'den', den: D },
      answerText: fr(n * k, D),
      hint: `${d} · ${k} = ${D}. Gang telleren med ${k} også.`,
      steps: [`${D} : ${d} = ${k}.`, `${fr(n, d)} = [${n}·${k}/${d}·${k}] = ${fr(n * k, D)}.`],
    };
  },
});

// ---------- Blandet tall og uekte brøk ----------

kind('bl_to_uekte', {
  topic: 'uekte', label: 'Til uekte brøk', input: 'frac',
  make(L) {
    const d = int(2, L === 1 ? 5 : L === 2 ? 9 : 12);
    return { w: int(1, L === 1 ? 3 : L === 2 ? 6 : 9), n: int(1, d - 1), d, fixed: L === 1 };
  },
  build({ w, n, d, fixed }) {
    const N = w * d + n;
    return {
      prompt: 'Skriv som uekte brøk.',
      expr: fixed ? `[${w} ${n}/${d}] = [?/${d}]` : `[${w} ${n}/${d}] = ?`,
      fixedDen: fixed ? d : null,
      answer: { type: 'frac', value: { n: N, d }, form: 'improper' },
      answerText: fr(N, d),
      hint: `Gang det hele tallet med nevneren, og legg til telleren: ${w} · ${d} + ${n}.`,
      steps: [
        `${w} ${w === 1 ? 'hel er' : 'hele er'} ${fr(w * d, d)}, fordi ${w} · ${d} = ${w * d}.`,
        `Legg til ${fr(n, d)}: ${w * d} + ${n} = ${N}.`,
        `${mixed(N, d)} = ${fr(N, d)}.`,
      ],
    };
  },
});

kind('uekte_to_bl', {
  topic: 'uekte', label: 'Til blandet tall', input: 'mixed',
  make(L) {
    const d = int(2, L === 1 ? 5 : L === 2 ? 9 : 12);
    return { N: int(1, L === 1 ? 3 : L === 2 ? 6 : 9) * d + int(1, d - 1), d };
  },
  build({ N, d }) {
    const w = Math.floor(N / d);
    const r = N % d;
    const extra = tidy(N, d).slice(1);
    return {
      prompt: 'Skriv som blandet tall.',
      expr: `${fr(N, d)} = ?`,
      answer: { type: 'frac', value: { n: N, d }, form: 'mixed' },
      answerText: mixedForms(N, d).join(' = '),
      hint: `Hvor mange ganger går ${d} opp i ${N}? Det som blir til overs, er telleren.`,
      steps: [
        `Hvor mange ganger går ${d} opp i ${N}? ${N} : ${d} = ${w} med ${r} i rest.`,
        `${w} blir det hele tallet. Resten ${r} blir telleren, og nevneren er fortsatt ${d}: ${mixed(N, d)}.`,
        ...extra,
      ],
    };
  },
});

// ---------- Regn med blandede tall ----------

function blMake(L, sub) {
  let d1;
  let d2;
  if ((L === 3 && !sub) || (L === 2 && sub && chance(0.5))) {
    d1 = int(2, 6);
    d2 = d1 * int(2, 3);
    if (chance(0.5)) [d1, d2] = [d2, d1];
  } else {
    d1 = int(3, L === 1 ? 9 : 12);
    d2 = d1;
  }
  const D = lcm(d1, d2);
  for (let tries = 0; tries < 200; tries += 1) {
    const a = int(1, d1 - 1);
    const b = int(1, d2 - 1);
    const A = a * (D / d1);
    const B = b * (D / d2);
    if (sub) {
      const w1 = int(2, 9);
      const w2 = int(1, w1 - 1);
      const borrow = A < B;
      if (A === B) continue;
      if (L < 3 && borrow) continue;
      if (L === 3 && !borrow && chance(0.7)) continue;
      return { w1, a, d1, w2, b, d2 };
    }
    if (L === 1 && A + B >= D) continue;
    return { w1: int(1, L === 1 ? 5 : 9), a, d1, w2: int(1, L === 1 ? 5 : 9), b, d2 };
  }
  return sub ? { w1: 5, a: 3, d1: 4, w2: 2, b: 1, d2: 4 } : { w1: 2, a: 1, d1: 5, w2: 3, b: 2, d2: 5 };
}

function blBuild({ w1, a, d1, w2, b, d2 }, sub) {
  const D = lcm(d1, d2);
  const A = a * (D / d1);
  const B = b * (D / d2);
  const op = sub ? MINUS : '+';
  const total = sub ? (w1 * D + A) - (w2 * D + B) : (w1 * D + A) + (w2 * D + B);
  const steps = [];
  if (d1 !== d2) steps.push(`Gjør nevnerne like. ${commonSteps(d1, d2)[0]}`, convStep(a, d1, D), convStep(b, d2, D));
  if (!sub) {
    const W = w1 + w2;
    const S = A + B;
    steps.push(`Legg sammen de hele: ${w1} + ${w2} = ${W}.`);
    steps.push(`Legg sammen brøkene: ${fr(A, D)} + ${fr(B, D)} = ${fr(S, D)}.`);
    if (S >= D) {
      steps.push(S === D ? `${fr(S, D)} er 1 hel. Da blir det ${W} + 1 = ${W + 1}.` : `${fr(S, D)} = ${mixed(S, D)}. Den hele legges til: ${W} + 1 = ${W + 1}.`);
    }
  } else if (A >= B) {
    steps.push(`Trekk fra de hele: ${w1} ${MINUS} ${w2} = ${w1 - w2}.`);
    steps.push(`Trekk fra brøkene: ${fr(A, D)} ${MINUS} ${fr(B, D)} = ${fr(A - B, D)}.`);
  } else {
    steps.push(`${fr(A, D)} er mindre enn ${fr(B, D)}, så du må låne 1 hel: [${w1} ${A}/${D}] = [${w1 - 1} ${A + D}/${D}].`);
    steps.push(`Trekk fra de hele: ${w1 - 1} ${MINUS} ${w2} = ${w1 - 1 - w2}.`);
    steps.push(`Trekk fra brøkene: ${fr(A + D, D)} ${MINUS} ${fr(B, D)} = ${fr(A + D - B, D)}.`);
  }
  const lines = mixedForms(total, D);
  steps.push(`Svaret er ${lines.join(' = ')}.`);
  return {
    prompt: 'Regn ut. Svar gjerne med blandet tall.',
    expr: `[${w1} ${a}/${d1}] ${op} [${w2} ${b}/${d2}] = ?`,
    answer: { type: 'frac', value: { n: total, d: D }, form: 'any' },
    answerText: lines.join(' = '),
    hint: [
      d1 !== d2 ? `Gjør nevnerne like først (${D}).` : '',
      sub && A < B ? 'Brøken du trekker fra er størst, så du må låne 1 hel først.' : 'Regn de hele tallene for seg og brøkene for seg.',
    ].filter(Boolean).join(' '),
    steps: steps.filter(Boolean),
  };
}

kind('bl_add', {
  topic: 'blandet', label: 'Pluss', input: 'mixed',
  make: (L) => blMake(L, false),
  build: (p) => blBuild(p, false),
});

kind('bl_sub', {
  topic: 'blandet', label: 'Minus', input: 'mixed',
  make: (L) => blMake(L, true),
  build: (p) => blBuild(p, true),
});

// ---------- Brøk i hverdagen ----------

export const UNITS = {
  L_dL: {
    from: 'liter', to: 'desiliter', short: 'dL', f: 10, one: '1 liter = 10 desiliter.',
    fr: [[[1, 2], [1, 5], [1, 10]], [[1, 4], [3, 4], [2, 5], [3, 10]], [[3, 5], [4, 5], [7, 10], [9, 10]]],
  },
  kg_g: {
    from: 'kilo', to: 'gram', short: 'g', f: 1000, one: '1 kilo = 1000 gram.',
    fr: [[[1, 2], [1, 4], [3, 4]], [[1, 5], [2, 5], [1, 10], [3, 10]], [[1, 8], [3, 8], [5, 8], [3, 20]]],
  },
  t_min: {
    from: 'time', to: 'minutter', short: 'min', f: 60, one: '1 time = 60 minutter.',
    fr: [[[1, 2], [1, 4], [3, 4]], [[1, 3], [2, 3], [1, 6], [1, 10]], [[5, 6], [1, 5], [2, 5], [1, 12], [5, 12]]],
  },
  m_cm: {
    from: 'meter', to: 'centimeter', short: 'cm', f: 100, one: '1 meter = 100 centimeter.',
    fr: [[[1, 2], [1, 4], [3, 4]], [[1, 5], [3, 5], [1, 10], [9, 10]], [[1, 20], [7, 20], [3, 25], [1, 50]]],
  },
};

kind('hv_unit', {
  topic: 'hverdag', label: 'Mål og enheter', input: 'num',
  make(L) {
    const u = pick(Object.keys(UNITS));
    const pool = UNITS[u].fr.slice(0, L).flat();
    const [n, d] = pick(pool);
    return { n, d, u };
  },
  build({ n, d, u }) {
    const U = UNITS[u];
    const one = U.f / d;
    const res = (U.f * n) / d;
    return {
      prompt: `Hvor mange ${U.to} er ${fr(n, d)} ${U.from}?`,
      unit: U.short,
      answer: { type: 'num', value: res },
      answerText: `${fmtNum(res)} ${U.short}`,
      hint: `${U.one} Del på ${d}${n > 1 ? `, og gang med ${n}` : ''}.`,
      steps: [
        U.one,
        `${fr(1, d)} ${U.from} = ${U.f} : ${d} = ${fmtNum(one)} ${U.short}.`,
        n > 1 ? `${fr(n, d)} ${U.from} = ${n} · ${fmtNum(one)} = ${fmtNum(res)} ${U.short}.` : null,
      ].filter(Boolean),
    };
  },
});

const DEC = [
  [[1, 2], [1, 4], [3, 4], [1, 10], [3, 10], [7, 10], [9, 10]],
  [[1, 5], [2, 5], [3, 5], [4, 5], [7, 100], [25, 100], [43, 100], [3, 20], [1, 20]],
  [[1, 8], [3, 8], [5, 8], [3, 25], [7, 50], [5, 4], [3, 2], [7, 5]],
];

kind('hv_decimal', {
  topic: 'hverdag', label: 'Desimaltall', input: 'num',
  make(L) {
    const [n, d] = pick(DEC.slice(0, L).flat());
    return { n, d };
  },
  build({ n, d }) {
    const v = n / d;
    const T = [10, 100, 1000].find((t) => t % d === 0);
    const k = T / d;
    const steps = [];
    if (k === 1) steps.push(`${fr(n, d)} betyr ${n} ${d === 10 ? 'tideler' : d === 100 ? 'hundredeler' : 'tusendeler'}. Det skrives ${fmtNum(v)}.`);
    else {
      steps.push(`Utvid så nevneren blir ${T}: [${n}·${k}/${d}·${k}] = ${fr(n * k, T)}.`);
      steps.push(`${fr(n * k, T)} = ${fmtNum(v)}.`);
    }
    if (n > d) steps.push(`Brøken er større enn 1, så tallet blir større enn 1.`);
    return {
      prompt: 'Skriv brøken som desimaltall.',
      expr: `${fr(n, d)} = ?`,
      answer: { type: 'num', value: v },
      answerText: fmtNum(v),
      hint: `Gjør nevneren om til ${T} først. Bruk komma, for eksempel 0,5.`,
      steps,
    };
  },
});

const OF = [
  (n, d, N) => `Hva er ${fr(n, d)} av ${N}?`,
  (n, d, N) => `Du har ${N} kroner og bruker ${fr(n, d)} av pengene. Hvor mange kroner bruker du?`,
  (n, d, N) => `Det er ${N} biter i en sjokoladeplate. Du spiser ${fr(n, d)} av dem. Hvor mange biter spiser du?`,
  (n, d, N) => `Klassen har ${N} elever. ${fr(n, d)} av dem spiller fotball. Hvor mange er det?`,
];

kind('hv_of', {
  topic: 'hverdag', label: 'Brøkdel av', input: 'num',
  make(L) {
    const d = pick([2, 3, 4, 5, 6, 8, 10]);
    const N = d * int(2, L === 1 ? 5 : L === 2 ? 10 : 12);
    const ctxs = N <= 30 ? [0, 1, 2, 3] : [0, 1, 2];
    return { n: int(1, d - 1), d, N, c: pick(ctxs) };
  },
  build({ n, d, N, c }) {
    const one = N / d;
    return {
      prompt: OF[c](n, d, N),
      answer: { type: 'num', value: one * n },
      answerText: String(one * n),
      hint: `Finn ${fr(1, d)} først: ${N} : ${d}.`,
      steps: [
        `${fr(1, d)} av ${N} = ${N} : ${d} = ${one}.`,
        n > 1 ? `${fr(n, d)} av ${N} = ${n} · ${one} = ${one * n}.` : null,
      ].filter(Boolean),
    };
  },
});

// Which kinds each topic uses in practice.
export const TOPIC_KINDS = Object.fromEntries(TOPICS.map((t) => [t.id, Object.values(KINDS).filter((k) => k.topic === t.id).map((k) => k.id)]));

// Two tasks per topic in the test, like a written test.
export const TEST_PLAN = {
  figur: ['fig_read', 'fig_shade'],
  lik: ['lik_add', 'lik_sub'],
  forkort: ['fk_simplest', 'fk_simplest'],
  utvid: ['ut_by', 'ut_to'],
  ulik: ['ul_add', 'ul_sub'],
  uekte: ['bl_to_uekte', 'uekte_to_bl'],
  blandet: ['bl_add', 'bl_sub'],
  hverdag: ['hv_unit', 'hv_decimal'],
};

// The tasks from the homework sheets, exactly as written there.
const S = (kind, p) => ({ kind, p, sheet: true });
export const SHEET = [
  S('fig_shade', { n: 2, d: 3, parts: 3, shape: 'pie' }),
  S('fig_shade', { n: 1, d: 6, parts: 6, shape: 'pie' }),
  S('fig_shade', { n: 1, d: 2, parts: 2, shape: 'tri' }),
  S('fig_shade', { n: 1, d: 8, parts: 8, shape: 'pie' }),
  S('fig_read', { k: 1, parts: 6, shape: 'pie', shaded: [2] }),
  S('fig_read', { k: 3, parts: 4, shape: 'pie', shaded: [1, 2, 3] }),
  S('fig_read', { k: 1, parts: 8, shape: 'pie', shaded: [6] }),
  S('fig_read', { k: 4, parts: 6, shape: 'pie', shaded: [0, 1, 3, 4] }),
  S('lik_add', { a: 3, b: 3, d: 4 }),
  S('lik_add', { a: 5, b: 6, d: 7 }),
  S('lik_add', { a: 16, b: 12, d: 25 }),
  S('lik_add', { a: 23, b: 54, d: 100 }),
  S('lik_add', { a: 6, b: 1, d: 9 }),
  S('lik_add', { a: 8, b: 4, d: 10 }),
  S('lik_sub', { a: 7, b: 4, d: 11 }),
  S('lik_sub', { a: 30, b: 22, d: 50 }),
  S('lik_sub', { a: 6, b: 4, d: 12 }),
  S('lik_sub', { a: 14, b: 13, d: 30 }),
  S('lik_sub', { a: 19, b: 11, d: 25 }),
  S('lik_sub', { a: 8, b: 7, d: 10 }),
  S('fk_simplest', { n: 4, d: 8 }),
  S('fk_simplest', { n: 10, d: 30 }),
  S('fk_simplest', { n: 8, d: 10 }),
  S('ut_by', { n: 3, d: 5, k: 2 }),
  S('ut_by', { n: 1, d: 4, k: 3 }),
  S('ut_by', { n: 4, d: 6, k: 5 }),
  S('ul_add', { a: 2, d1: 12, b: 2, d2: 4 }),
  S('ul_add', { a: 1, d1: 4, b: 6, d2: 8 }),
  S('ul_sub', { a: 2, d1: 3, b: 1, d2: 6 }),
  S('ul_sub', { a: 11, d1: 12, b: 2, d2: 3 }),
  S('ul_add', { a: 2, d1: 3, b: 1, d2: 6 }),
  S('ul_sub', { a: 10, d1: 10, b: 4, d2: 5 }),
  S('bl_to_uekte', { w: 2, n: 2, d: 4, fixed: false }),
  S('bl_to_uekte', { w: 6, n: 1, d: 9, fixed: false }),
  S('bl_to_uekte', { w: 5, n: 5, d: 7, fixed: false }),
  S('uekte_to_bl', { N: 15, d: 6 }),
  S('uekte_to_bl', { N: 7, d: 5 }),
  S('uekte_to_bl', { N: 13, d: 3 }),
  S('bl_add', { w1: 3, a: 3, d1: 5, w2: 5, b: 4, d2: 5 }),
  S('bl_add', { w1: 5, a: 3, d1: 7, w2: 5, b: 6, d2: 7 }),
  S('bl_add', { w1: 1, a: 6, d1: 18, w2: 9, b: 8, d2: 18 }),
  S('bl_add', { w1: 2, a: 8, d1: 15, w2: 6, b: 2, d2: 15 }),
  S('bl_add', { w1: 1, a: 1, d1: 4, w2: 2, b: 1, d2: 12 }),
  S('bl_add', { w1: 3, a: 1, d1: 3, w2: 2, b: 4, d2: 6 }),
  S('hv_unit', { n: 3, d: 4, u: 'L_dL' }),
  S('hv_unit', { n: 3, d: 4, u: 'kg_g' }),
  S('hv_decimal', { n: 3, d: 4 }),
];

