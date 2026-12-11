// Arcade: three short games with fractions.
import { int, pick, chance, shuffle } from './rng.js';
import { fr } from './frac.js';
import {
  buildQ, fresh, checkAnswer, levelFor, statement,
} from './engine.js';
import { KINDS } from './topics.js';
import {
  state, save, recordArcade, markPlayedToday, scoreOf,
} from './store.js';
import { ARCADE, arcadeById } from './arcade-data.js';
import { sound, vibrate, confetti } from './fx.js';
import {
  bind, setText, esc, award, badgeList, math, figureSvg, fiHtml, fiSetup, fiRead, fiFocus,
} from './ui.js';

const PENALTY_MS = 3000;

let def = null;
let game = null;
let running = false;
let raf = 0;
let timers = [];

const later = (fn, ms) => {
  const id = setTimeout(() => { if (running) fn(); }, ms);
  timers.push(id);
};

const bestText = () => {
  const best = state.arcade[def.id]?.best;
  return best ? `Rekord: ${best} ${def.unit}` : 'Ingen rekord ennå';
};

export function renderArcadeMenu() {
  bind('arcadeList').innerHTML = ARCADE.map((a) => {
    const best = state.arcade[a.id]?.best;
    return `<li><a class="arcade-card" href="#/arkade/${a.id}">
      <span class="arcade-icon" aria-hidden="true">${a.icon}</span>
      <span class="arcade-info"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span>
      <span class="arcade-best">${esc(best ? `Rekord: ${best} ${a.unit}` : 'Ikke spilt')}</span></a></li>`;
  }).join('');
}

export function prepare(id) {
  stop();
  def = arcadeById(id);
  if (!def) return false;
  setText('arcTitle', `${def.icon} ${def.name}`);
  setText('arcScore', '');
  setText('arcDesc', def.desc);
  setText('arcRules', def.rules);
  setText('arcBest', bestText());
  bind('arcStart').hidden = false;
  bind('arcBody').hidden = true;
  bind('arcEnd').hidden = true;
  bind('arcTimerWrap').hidden = true;
  return true;
}

export function start() {
  stop();
  running = true;
  bind('arcStart').hidden = true;
  bind('arcEnd').hidden = true;
  const body = bind('arcBody');
  body.hidden = false;
  body.innerHTML = '';
  game = MODES[def.id]();
  game.start(body);
}

export function stop() {
  running = false;
  cancelAnimationFrame(raf);
  timers.forEach(clearTimeout);
  timers = [];
}

function countdown(ms, onEnd) {
  const t = { ends: performance.now() + ms };
  const fill = bind('arcTimer');
  bind('arcTimerWrap').hidden = false;
  const loop = (now) => {
    if (!running) return;
    const left = Math.max(0, t.ends - now);
    fill.style.width = `${(left / ms) * 100}%`;
    fill.classList.toggle('timer-fill--low', left < 10000);
    if (left <= 0) { onEnd(); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return t;
}

const scoreLabel = (n) => setText('arcScore', `${def.icon} ${n}`);
const hit = (combo) => { sound.correct(combo); vibrate(15); };
const miss = () => { sound.wrong(); vibrate([40, 40, 60]); };

function finish(score, xp) {
  if (!running) return;
  stop();
  const record = recordArcade(def.id, score);
  state.xp += Math.max(0, Math.round(xp));
  markPlayedToday();
  save();
  const earned = award();
  bind('arcBody').hidden = true;
  bind('arcTimerWrap').hidden = true;
  bind('arcEnd').hidden = false;
  setText('arcEndTitle', record && score > 0 ? 'Ny rekord! 🎉' : 'Ferdig!');
  setText('arcEndScore', `${score} ${def.unit}. ${bestText()}. +${Math.round(xp)} XP`);
  bind('arcBadges').innerHTML = badgeList(earned);
  if (record && score > 0) { sound.fanfare(); confetti(); }
  bind('arcEnd').querySelector('[data-action="arc-go"]').focus({ preventScroll: true });
}

// ---------- the games ----------

const MODES = {
  jakt: () => {
    let score = 0;
    let combo = 0;
    let cur = null;
    let locked = false;
    let timer = null;
    const next = () => {
      cur = statement();
      locked = false;
      const st = bind('tfStatement');
      st.className = 'tf-statement expr';
      st.innerHTML = math(cur.text);
      setText('tfNote', '');
    };
    return {
      start(body) {
        body.innerHTML = `<div class="question"><p class="prompt">Stemmer det?</p>
          <p class="tf-statement expr" data-bind="tfStatement"></p><p class="note" data-bind="tfNote" aria-live="polite"></p>
          <div class="tf-buttons"><button class="btn tf-btn tf-btn--yes" type="button" data-tf="1">✔ Stemmer</button>
          <button class="btn tf-btn tf-btn--no" type="button" data-tf="0">✘ Stemmer ikke</button></div></div>`;
        scoreLabel(0);
        timer = countdown(60000, () => finish(score, score * 4));
        next();
      },
      click(el) {
        if (el.dataset.tf === undefined || locked) return;
        locked = true;
        const correct = (el.dataset.tf === '1') === cur.right;
        const st = bind('tfStatement');
        if (correct) {
          score += 1;
          combo += 1;
          state.bestStreak = Math.max(state.bestStreak, combo);
          hit(combo);
          st.classList.add('tf-statement--ok');
          scoreLabel(score);
          later(next, 350);
        } else {
          combo = 0;
          miss();
          timer.ends -= PENALTY_MS;
          st.classList.add('tf-statement--bad');
          bind('tfNote').innerHTML = cur.right ? 'Det stemte faktisk!' : `Riktig er: ${math(cur.fix)}`;
          later(next, 1800);
        }
      },
    };
  },

  // Shade the ordered fraction of a pizza. Orders get harder as you go.
  pizza: () => {
    let score = 0;
    let order = null;
    let locked = false;
    let timer = null;
    const next = () => {
      const d = pick(score < 4 ? [2, 3, 4] : score < 8 ? [3, 4, 6, 8] : [4, 5, 6, 8]);
      const n = int(1, d - 1);
      const m = score >= 6 && d * 2 <= 12 && chance(0.5) ? 2 : 1;
      order = { n, d, parts: d * m };
      locked = false;
      bind('pzOrder').innerHTML = `Bestilling: ${math(fr(n, d))} med ost`;
      bind('pzFig').innerHTML = figureSvg({
        shape: 'pie', parts: order.parts, interactive: true, cls: 'fig--pizza', label: 'Pizza å fylle',
      });
      setText('pzNote', m > 1 ? `Denne pizzaen er delt i ${order.parts} biter.` : '');
      setText('pzCount', `0 av ${order.parts} biter`);
    };
    const count = () => bind('pzFig').querySelectorAll('.fig-part--on').length;
    return {
      start(body) {
        body.innerHTML = `<div class="question pizza">
          <p class="prompt" data-bind="pzOrder" aria-live="polite"></p>
          <div class="figure" data-bind="pzFig"></div>
          <p class="note" data-bind="pzNote" aria-live="polite"></p>
          <p class="shade-count" data-bind="pzCount"></p>
          <button class="btn btn--big" type="button" data-pz="serve">Server 🍕</button></div>`;
        scoreLabel(0);
        timer = countdown(60000, () => finish(score, score * 6));
        next();
      },
      click(el) {
        if (locked) return;
        if (el.classList.contains('fig-part')) {
          const on = !el.classList.contains('fig-part--on');
          el.classList.toggle('fig-part--on', on);
          el.setAttribute('aria-pressed', String(on));
          sound.tick();
          setText('pzCount', `${count()} av ${order.parts} biter`);
          return;
        }
        if (el.dataset.pz !== 'serve') return;
        const k = count();
        const want = (order.n * order.parts) / order.d;
        if (k === want) {
          score += 1;
          hit(score);
          scoreLabel(score);
          locked = true;
          setText('pzNote', 'Fornøyd kunde! 😋');
          later(next, 500);
        } else {
          miss();
          timer.ends -= PENALTY_MS;
          locked = true;
          bind('pzNote').innerHTML = `${math(fr(order.n, order.d))} er ${want} av ${order.parts} biter. Du hadde ${k}.`;
          later(next, 1800);
        }
      },
    };
  },

  // Typing race with quick calculation tasks.
  stafett: () => {
    const LIST = ['lik_add', 'lik_sub', 'fk_simplest', 'bl_to_uekte', 'uekte_to_bl', 'ut_by', 'hv_of', 'ul_add'];
    let score = 0;
    let q = null;
    let timer = null;
    let locked = false;
    let retried = false;
    let bag = [];
    const next = () => {
      if (!bag.length) bag = shuffle(LIST);
      const kind = bag.pop();
      q = buildQ(fresh(kind, Math.min(2, levelFor(scoreOf(KINDS[kind].topic)))));
      locked = false;
      retried = false;
      bind('stQ').innerHTML = `<p class="prompt">${math(q.prompt)}</p>${q.expr ? `<p class="expr">${math(q.expr)}</p>` : ''}`;
      const form = bind('stForm');
      fiSetup(form, q);
      setText('stHint', '');
      fiFocus(form);
    };
    return {
      start(body) {
        body.innerHTML = `<div class="qcard qcard--small" data-bind="stQ"></div>
          <form class="answer" data-bind="stForm" autocomplete="off" novalidate>
            ${fiHtml()}
            <div class="row row--2"><button class="btn" type="button" data-st="skip">Hopp over</button><button class="btn btn--big" type="submit">Svar</button></div>
            <p class="typed-hint" data-bind="stHint" aria-live="polite"></p>
          </form>`;
        bind('stForm').addEventListener('submit', (ev) => {
          ev.preventDefault();
          if (!running || locked) return;
          const res = checkAnswer(q, fiRead(bind('stForm')));
          if (res.ok === null) { setText('stHint', res.hint); return; }
          if (res.issue && !retried) {
            retried = true;
            bind('stHint').innerHTML = `${math(res.issue)} Prøv igjen.`;
            return;
          }
          if (res.ok) {
            score += 1;
            hit(score);
            scoreLabel(score);
            next();
          } else {
            locked = true;
            miss();
            bind('stHint').innerHTML = `Riktig: ${math(q.answerText)}`;
            later(next, 1600);
          }
        });
        scoreLabel(0);
        timer = countdown(90000, () => finish(score, score * 8));
        next();
      },
      click(el) {
        if (el.dataset.st === 'skip' && !locked) {
          timer.ends -= 5000;
          miss();
          next();
        }
      },
    };
  },
};

export function handleClick(el) {
  if (game && running && game.click) game.click(el);
}

export function handleKey(n) {
  if (!running) return;
  const btn = bind('arcBody').querySelectorAll('.tf-btn')[n - 1];
  if (btn && !btn.disabled) btn.click();
}
