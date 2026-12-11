// Fraction arithmetic, parsing and the small markup used for display.
// Markup: [3/4] is a fraction, [2 1/4] a mixed number. Numerator and denominator
// may hold "3·4", "8:2" or "?" (an empty box). Everything else is plain text.

export function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

export const lcm = (a, b) => (a / gcd(a, b)) * b;
export const simp = (n, d) => { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
export const same = (a, b) => a.n * b.d === b.n * a.d;
export const isSimplest = (n, d) => gcd(n, d) === 1;

export const fr = (n, d) => `[${n}/${d}]`;

// Mixed form without simplifying: 6/4 -> [1 2/4], 8/4 -> 2, 3/4 -> [3/4].
export function mixed(n, d) {
  const w = Math.floor(n / d);
  const r = n % d;
  if (r === 0) return String(w);
  if (w === 0) return fr(r, d);
  return `[${w} ${r}/${d}]`;
}

// The simplest way to write a value: proper fraction or mixed number, fully reduced.
export function best(n, d) {
  const s = simp(n, d);
  return s.n >= s.d ? mixed(s.n, s.d) : fr(s.n, s.d);
}

// Every useful way to write the answer, in the order a pupil would get there.
export function forms(n, d) {
  const out = [fr(n, d)];
  if (n >= d) out.push(mixed(n, d));
  out.push(best(n, d));
  return [...new Set(out)];
}

// For mixed-number tasks: start from the mixed form, then reduce.
export function mixedForms(n, d) {
  return [...new Set([n >= d ? mixed(n, d) : fr(n, d), best(n, d)])];
}

export function fmtNum(x) {
  const r = Math.round(x * 1e6) / 1e6;
  return String(r).replace('.', ',');
}

export function parseNum(s) {
  const t = String(s ?? '').replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
  return Number(t);
}

const clean = (s) => String(s ?? '').replace(/\s+/g, '');

// Read the three answer boxes: whole number (optional), numerator, denominator.
export function parseFrac(raw) {
  const w = clean(raw.w);
  let n = clean(raw.n);
  let d = clean(raw.d);
  if (n.includes('/') && !d) [n, d] = n.split('/', 2);
  if (!w && !n && !d) return { ok: false, hint: 'Skriv svaret ditt først.' };
  if ([w, n, d].some((x) => x && !/^\d+$/.test(x))) return { ok: false, hint: 'Bruk bare tall i rutene.' };
  if (!n && !d) {
    const W = Number(w);
    return { ok: true, n: W, d: 1, w: W, fn: 0, fd: 1, hasWhole: true, intOnly: true };
  }
  if (n && !d) return { ok: false, hint: 'Skriv nevneren også, tallet under streken.' };
  if (!n && d) return { ok: false, hint: 'Skriv telleren også, tallet over streken.' };
  const N = Number(n);
  const D = Number(d);
  const W = w ? Number(w) : 0;
  if (D === 0) return { ok: false, hint: 'Nevneren kan ikke være 0.' };
  return { ok: true, n: W * D + N, d: D, w: W, fn: N, fd: D, hasWhole: W > 0, intOnly: false };
}

// How the pupil's answer looks, as markup.
export function givenMarkup(g) {
  if (g.intOnly) return String(g.w);
  if (g.hasWhole) return `[${g.w} ${g.fn}/${g.fd}]`;
  return fr(g.fn, g.fd);
}

// Turn markup into plain text for screen readers and aria-labels.
export function plain(s) {
  return String(s)
    .replace(/\[(\d+) ([^\]/ ]+)\/([^\]/ ]+)\]/g, '$1 og $2/$3')
    .replace(/\[([^\]/ ]+)\/([^\]/ ]+)\]/g, '$1/$2');
}
