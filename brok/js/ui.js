// DOM helpers shared by app.js and arcade.js: fraction rendering and the answer boxes.
import { save } from './store.js';
import { checkBadges } from './badges.js';
import { sound } from './fx.js';
import { plain } from './frac.js';
import { figureSvg } from './figure.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const binds = (name) => [...document.querySelectorAll(`[data-bind="${name}"]`)];
export const bind = (name) => binds(name)[0];
export const setText = (name, text) => binds(name).forEach((n) => { n.textContent = text; });

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ---------- fractions ----------

const cell = (t) => (t === '?' ? '<span class="qbox">?</span>' : t);

function fracSpan(n, d, sr) {
  return `<span class="frac"><span class="frac-v" aria-hidden="true"><span class="frac-n">${cell(n)}</span><span class="frac-d">${cell(d)}</span></span><span class="sr">${sr}</span></span>`;
}

// Markup -> HTML. [3/4] becomes a stacked fraction, [2 1/4] a mixed number, a lone ? an empty box.
export function math(markup) {
  return esc(markup)
    .replace(/\[(\d+) ([^\]/ ]+)\/([^\]/ ]+)\]/g, (_, w, n, d) => `<span class="mixed"><span class="mixed-w" aria-hidden="true">${w}</span>${fracSpan(n, d, ` ${w} og ${n}/${d} `)}</span>`)
    .replace(/\[([^\]/ ]+)\/([^\]/ ]+)\]/g, (_, n, d) => fracSpan(n, d, ` ${n}/${d} `))
    .replace(/(^|\s)\?(?=\s|$)/g, '$1<span class="qbox" aria-label="spørsmål">?</span>');
}

export { plain, figureSvg };

// ---------- answer boxes ----------

const box = (cls, label, extra = '') => `<input class="fi-box ${cls}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="4" aria-label="${label}" ${extra}>`;

export function fiHtml() {
  return `<div class="fi">
    <span class="fi-whole">${box('fi-w', 'Hele tall. Kan stå tomt.', 'enterkeyhint="next"')}<small aria-hidden="true">hele</small></span>
    <span class="fi-frac">${box('fi-n', 'Teller, tallet over streken', 'enterkeyhint="next"')}<span class="fi-line" aria-hidden="true"></span>${box('fi-d', 'Nevner, tallet under streken', 'enterkeyhint="done"')}</span>
    <span class="fi-numwrap"><input class="fi-box fi-x" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="10" aria-label="Svar" enterkeyhint="done"><span class="fi-unit"></span></span>
  </div>`;
}

// Prepare the boxes for a question: 'frac' (teller/nevner), 'mixed' (+ hele), 'num' (one number).
export function fiSetup(root, q) {
  const fi = root.querySelector('.fi');
  fi.className = `fi fi--${q.input}`;
  fi.querySelectorAll('input').forEach((i) => { i.value = ''; i.disabled = false; i.readOnly = false; i.classList.remove('fi-box--fixed'); });
  const d = fi.querySelector('.fi-d');
  if (q.fixedDen) {
    d.value = String(q.fixedDen);
    d.readOnly = true;
    d.classList.add('fi-box--fixed');
  }
  fi.querySelector('.fi-unit').textContent = q.unit || '';
}

export function fiRead(root) {
  const v = (c) => root.querySelector(c).value;
  return { w: v('.fi-w'), n: v('.fi-n'), d: v('.fi-d'), x: v('.fi-x') };
}

export function fiDisable(root, off = true) {
  root.querySelectorAll('.fi input').forEach((i) => { i.disabled = off; });
}

const visibleBoxes = (fi) => [...fi.querySelectorAll('input')].filter((i) => i.offsetParent !== null && !i.readOnly);

export function fiFocus(root) {
  const fi = root.querySelector('.fi');
  const list = visibleBoxes(fi);
  const target = fi.classList.contains('fi--mixed') ? list.find((i) => i.classList.contains('fi-n')) : list[0];
  (target || list[0])?.focus({ preventScroll: true });
}

// Enter moves to the next empty box before it submits.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || !ev.target.matches || !ev.target.matches('.fi-w, .fi-n')) return;
  const fi = ev.target.closest('.fi');
  const list = visibleBoxes(fi);
  const next = list[list.indexOf(ev.target) + 1];
  if (next && !next.value) {
    ev.preventDefault();
    next.focus();
  }
});

// ---------- misc ----------

let toastTimer = null;
export function toast(html, ms = 2800) {
  const t = bind('toast');
  t.innerHTML = html;
  t.hidden = false;
  t.classList.remove('toast--show');
  void t.offsetWidth; // restart animation
  t.classList.add('toast--show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

// Check for new badges, celebrate them, and return them.
export function award() {
  const earned = checkBadges();
  if (earned.length) {
    save();
    sound.badge();
    toast(earned.slice(0, 3).map((b) => `<span aria-hidden="true">${b.icon}</span> Nytt merke: <b>${esc(b.title)}</b>`).join('<br>')
      + (earned.length > 3 ? `<br>... og ${earned.length - 3} til!` : ''), 3600);
  }
  return earned;
}

export function badgeList(list) {
  return list.map((b) => `<li><span aria-hidden="true">${b.icon}</span> <b>${esc(b.title)}</b> <small>${esc(b.desc)}</small></li>`).join('');
}

export function starsHtml(n) {
  return [1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('');
}
