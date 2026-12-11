import {
  buildQ, checkAnswer, solve, makeRound, makeTest, makeSheet, makeMistakes, similarOf, starsFor, starsForScore,
  keyOf, MASTERED, sheetTasks,
} from './engine.js';
import { TOPICS, topicById } from './topics.js';
import {
  state, save, reset, rankFor, recordAnswer, markPlayedToday, rememberQuestions, ALL, activeTopic, activeTopics,
  scoreOf, scores, masteredCount, progressOf, mistakesFor,
} from './store.js';
import {
  BADGES, CATEGORIES, badgeProgress, checkBadges, themeCtx,
} from './badges.js';
import { THEMES, themeById } from './themes.js';
import { RULES } from './data.js';
import { sound, vibrate, confetti } from './fx.js';
import * as arcade from './arcade.js';
import {
  $, bind, setText, esc, toast, award, badgeList, starsHtml, math, plain, figureSvg,
  fiHtml, fiSetup, fiRead, fiDisable, fiFocus,
} from './ui.js';

const ROUND_LENGTH = 12;
const MAX_REPEATS = 3;

bind('fiSlot').innerHTML = fiHtml();
const answerForm = bind('answerForm');

// ---------- look ----------

function applyStyle() {
  const theme = themeById(state.style.theme);
  document.documentElement.dataset.theme = theme.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.color);
}
applyStyle();

// ---------- screens / routing ----------

const screens = {};
document.querySelectorAll('[data-screen]').forEach((s) => { screens[s.dataset.screen] = s; });
let current = null;

function show(name) {
  if (current !== name && current === 'arcadeplay') arcade.stop();
  if (current === name) return;
  Object.entries(screens).forEach(([k, s]) => { s.hidden = k !== name; });
  current = name;
  window.scrollTo(0, 0);
  const h = screens[name].querySelector('h1, h2');
  if (h && document.activeElement !== document.body) {
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }
}

const MODES = {
  ov: 'practice', prove: 'test', feil: 'mistakes', ark: 'sheet',
};

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [page, arg] = hash.split('/');
  switch (page) {
    case 'temaer': renderTopics(); show('temaer'); break;
    case 'ov':
    case 'prove':
    case 'feil':
    case 'ark': renderIntro(MODES[page]); show('intro'); break;
    case 'spill':
      if (!game.queue.length || game.done) { location.hash = '#/'; return; }
      show('game');
      focusQuestion();
      break;
    case 'resultat': if (!game.done) { location.hash = '#/'; return; } show('result'); break;
    case 'arkade':
      if (arg) {
        if (!arcade.prepare(arg)) { location.hash = '#/arkade'; return; }
        show('arcadeplay');
      } else {
        arcade.renderArcadeMenu();
        show('arcade');
      }
      break;
    case 'regler': renderRules(); show('regler'); break;
    case 'merker': renderBadges(); show('merker'); break;
    case 'stil': renderStyle(); show('stil'); break;
    case 'innstillinger': renderSettings(); show('innstillinger'); break;
    default: renderHome(); show('home');
  }
}

window.addEventListener('hashchange', route);

// ---------- home ----------

function renderHome() {
  const rank = rankFor(state.xp);
  setText('rank', rank.title);
  setText('masteredChip', `${masteredCount()}/${TOPICS.length}`);
  setText('days', String(state.days.count));
  setText('badgeChip', `${state.badges.length}/${BADGES.length}`);
  const pct = Math.round(rank.progress * 100);
  const bar = bind('xpbar');
  bar.setAttribute('aria-valuenow', String(pct));
  bar.querySelector('.xpbar-fill').style.width = `${pct}%`;
  setText('xptext', rank.next ? `${state.xp} XP. ${rank.next.xp - state.xp} til ${rank.next.title}.` : `${state.xp} XP. Du har nådd toppen!`);

  const topic = activeTopic();
  const p = progressOf(activeTopics());
  setText('topicIcon', topic.icon);
  setText('topicTitle', topic.title);
  setText('topicProgress', topic.id === 'alle' ? `${masteredCount()} av ${TOPICS.length} temaer mestret` : `${p} % mestret`);
  bind('topicBar').style.width = `${p}%`;
  setText('testText', state.totals.tests ? `Beste resultat: ${state.totals.testBest} %. Prøv igjen!` : '16 oppgaver som på prøven, uten hjelp');
  const m = mistakesFor(activeTopics()).length;
  setText('mistakesText', m ? `${m} ${m === 1 ? 'oppgave' : 'oppgaver'} å øve mer på` : 'Ingen feil ennå');
}

// ---------- topics ----------

function renderTopics() {
  const all = [ALL, ...TOPICS];
  bind('topicList').innerHTML = all.map((t) => {
    const on = state.active === t.id || (t.id === 'alle' && !topicById(state.active));
    const score = t.id === 'alle' ? progressOf(TOPICS.map((x) => x.id)) : Math.floor(scoreOf(t.id));
    const stars = t.id === 'alle' ? '' : `<span class="topic-stars" aria-label="${starsForScore(score)} av 3 stjerner">${starsHtml(starsForScore(score))}</span>`;
    const info = t.id === 'alle' ? `${masteredCount()} av ${TOPICS.length} temaer mestret` : `${score} % ${score >= MASTERED ? '· mestret ✔' : ''}`;
    return `<li class="week-item${on ? ' week-item--on' : ''}">
      <button class="week-pick" type="button" data-topic="${t.id}" aria-pressed="${on}">
        <span class="week-radio" aria-hidden="true">${on ? '✔' : t.icon}</span>
        <span class="week-text"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small><small>${stars} ${esc(info)}</small></span>
      </button>
    </li>`;
  }).join('');
}

// ---------- intro ----------

let pendingMode = null;

function renderIntro(mode) {
  pendingMode = mode;
  const topic = activeTopic();
  const ids = activeTopics();
  let title;
  let text;
  let ready = true;
  const facts = [];
  if (mode === 'practice') {
    title = '✏️ Øv';
    text = 'Regn ut og skriv svaret selv. Står du fast, trykk 💡 Hjelp. Etter hver oppgave kan du se utregningen. Bommer du, får du en lignende oppgave senere i runden.';
    facts.push(`${ROUND_LENGTH} oppgaver`, 'blir vanskeligere når du blir flinkere');
  } else if (mode === 'test') {
    title = '📝 Prøve';
    text = 'To oppgaver fra hvert tema, som på en ekte prøve. Ingen hjelp, og du får ikke vite om det var riktig før til slutt. Da ser du utregningen på det som ble feil.';
    facts.push('16 oppgaver', 'alle temaer');
    if (state.totals.tests) facts.push(`beste: ${state.totals.testBest} %`);
  } else if (mode === 'sheet') {
    const n = sheetTasks(ids).length;
    title = '📄 Arket';
    text = 'Oppgavene fra arbeidsarket, med de samme tallene. Fint for å sjekke leksa. Du kan bruke hjelp og se utregningen.';
    facts.push(`${Math.min(n, 14)} av ${n} oppgaver fra arket`);
    ready = n > 0;
  } else {
    const n = mistakesFor(ids).length;
    title = '🩹 Mine feil';
    text = n
      ? 'Oppgavene du har bommet på kommer igjen, og så får du en lignende oppgave til hver. Når du klarer en uten hjelp, forsvinner den fra lista.'
      : 'Du har ingen feil å øve på her. Spill noen runder, så samler appen opp det du bommer på. 🎉';
    if (n) facts.push(`${Math.min(n, 6) * 2} oppgaver`);
    ready = n > 0;
  }
  setText('introTitle', title);
  setText('introSub', mode === 'test' ? 'Alle temaer' : topic.title);
  setText('introText', text);
  setText('introHint', facts.join(' · '));
  bind('startBtn').hidden = !ready;
  const tip = bind('introTip');
  const rule = mode !== 'test' && ids.length === 1 ? RULES.find((r) => r.topic === ids[0]) : null;
  tip.hidden = !rule;
  tip.innerHTML = rule ? `<h2>Husk</h2><ul>${rule.lines.map((l) => `<li>${math(l)}</li>`).join('')}</ul><p class="rule-example">${math(rule.example)}</p>` : '';
}

// ---------- game ----------

const game = {
  mode: null, queue: [], index: 0, total: 0, firstTry: 0, scored: 0, repeats: 0, hints: 0,
  combo: 0, bestCombo: 0, xp: 0, earned: [], answers: [], results: [],
  answered: false, done: false, q: null, hinted: false, retried: false,
};

function startGame(mode) {
  const ids = activeTopics();
  let queue;
  if (mode === 'test') queue = makeTest();
  else if (mode === 'sheet') queue = makeSheet(ids, 14);
  else if (mode === 'mistakes') queue = makeMistakes(mistakesFor(ids), scores());
  else queue = makeRound({ topics: ids, length: ROUND_LENGTH, scores: scores(), recent: state.recent });
  if (!queue.length) return false;
  Object.assign(game, {
    mode, queue, index: 0, total: queue.length, firstTry: 0, scored: 0, repeats: 0, hints: 0,
    combo: 0, bestCombo: 0, xp: 0, earned: [], answers: [], results: [],
    answered: false, done: false, q: null, hinted: false, retried: false,
  });
  if (mode === 'practice') rememberQuestions(queue.map(keyOf));
  save();
  return true;
}

function renderDots() {
  const len = game.total;
  const dots = [];
  for (let i = 0; i < len; i += 1) {
    const r = game.results[i];
    const cls = game.mode === 'test' ? (r !== undefined ? 'dot--done' : '') : (r === true ? 'dot--ok' : r === false ? 'dot--bad' : '');
    dots.push(`<span class="dot ${cls} ${i === game.scored && !game.q?.repeat ? 'dot--now' : ''}"></span>`);
  }
  bind('dots').innerHTML = dots.join('') + (game.q?.repeat ? '<span class="repeat-tag">Lignende oppgave</span>' : '');
  setText('progressText', game.q?.repeat ? 'En lignende oppgave, siden du bommet på en.' : `Oppgave ${game.scored + 1} av ${len}.`);
}

const exam = () => game.mode === 'test';

function figureLabel(f) {
  return `Figur delt i ${f.parts} like deler, ${f.shaded.length} er fargelagt`;
}

function showQuestion() {
  const spec = game.queue[game.index];
  const q = { ...buildQ(spec), repeat: !!spec.repeat };
  game.q = q;
  game.answered = false;
  game.hinted = false;
  game.retried = false;
  bind('feedback').hidden = true;
  setText('combo', game.combo >= 2 ? `🔥 ${game.combo}` : '');
  renderDots();

  const topic = topicById(q.topic);
  setText('kindTag', `${topic.icon} ${topic.title} · ${q.label}${q.sheet ? ' · fra arket' : ''}`);
  bind('prompt').innerHTML = math(q.prompt);
  const expr = bind('expr');
  expr.hidden = !q.expr;
  expr.innerHTML = q.expr ? math(q.expr) : '';
  const fig = bind('figure');
  fig.hidden = !q.figure;
  if (q.figure) {
    const interactive = q.input === 'shade';
    fig.innerHTML = figureSvg({ ...q.figure, interactive, label: interactive ? 'Figur å fargelegge' : figureLabel(q.figure) });
  } else fig.innerHTML = '';
  const note = bind('note');
  note.hidden = !q.note;
  note.innerHTML = q.note ? math(q.note) : '';
  const hintBox = bind('hintBox');
  hintBox.hidden = true;
  hintBox.innerHTML = '';
  bind('hintBtn').hidden = exam();
  bind('hintBtn').disabled = false;

  const opts = bind('options');
  const shade = bind('shadeBar');
  opts.hidden = q.input !== 'mc';
  shade.hidden = q.input !== 'shade';
  answerForm.hidden = q.input === 'mc' || q.input === 'shade';
  if (q.input === 'mc') {
    const figs = q.options.some((o) => o.fig);
    opts.classList.toggle('options--figs', figs);
    opts.innerHTML = q.options.map((o, i) => `<button class="option" type="button" data-opt="${i}" aria-label="${esc(o.aria || plain(o.label))}">
      ${o.fig ? figureSvg({ ...o.fig, label: o.aria }) : math(o.label)}</button>`).join('');
  } else opts.innerHTML = '';
  if (q.input === 'shade') {
    updateShadeCount();
    setText('shadeHint', '');
    shade.querySelectorAll('button').forEach((b) => { b.disabled = false; });
  }
  if (!answerForm.hidden) {
    fiSetup(answerForm, q);
    bind('answerBtn').disabled = false;
    const hint = bind('answerHint');
    hint.textContent = q.input === 'mixed' ? 'Blandet tall? Skriv de hele i ruta til venstre.' : q.input === 'num' ? 'Bruk komma for desimaler, for eksempel 7,5.' : '';
    hint.classList.remove('typed-hint--warn');
  }
  focusQuestion();
}

function focusQuestion() {
  const q = game.q;
  if (!q || game.answered) return;
  if (!answerForm.hidden) fiFocus(answerForm);
  else bind('prompt').focus({ preventScroll: true });
}

// ---------- shading ----------

const shadedParts = () => bind('figure').querySelectorAll('.fig-part--on').length;

function updateShadeCount() {
  const q = game.q;
  if (!q || q.input !== 'shade') return;
  setText('shadeCount', `Fargelagt: ${shadedParts()} av ${q.figure.parts} deler`);
}

function toggleShade(part) {
  if (!game.q || game.q.input !== 'shade' || game.answered) return;
  const on = !part.classList.contains('fig-part--on');
  part.classList.toggle('fig-part--on', on);
  part.setAttribute('aria-pressed', String(on));
  sound.tick();
  updateShadeCount();
  setText('shadeHint', '');
}

// ---------- answering ----------

function submit(raw) {
  const q = game.q;
  if (!q || game.answered) return;
  const res = checkAnswer(q, raw);
  const hintEl = q.input === 'shade' ? bind('shadeHint') : bind('answerHint');
  if (res.ok === null) {
    hintEl.textContent = res.hint;
    hintEl.classList.add('typed-hint--warn');
    if (q.input !== 'shade') fiFocus(answerForm);
    return;
  }
  // Right value, wrong form: one free retry in practice, like a teacher would ask.
  if (res.issue && !exam() && !game.retried) {
    game.retried = true;
    hintEl.innerHTML = `${math(res.issue)} Prøv igjen.`;
    hintEl.classList.add('typed-hint--warn');
    fiFocus(answerForm);
    return;
  }
  onAnswer(res.ok, res);
}

function onAnswer(correct, res = {}, chosenBtn = null) {
  if (game.answered) return;
  game.answered = true;
  const q = game.q;
  bind('hintBtn').disabled = true;
  recordAnswer(q, correct, { hinted: game.hinted || game.retried });

  if (!q.repeat) {
    game.results[game.scored] = correct;
    game.scored += 1;
    if (correct) game.firstTry += 1;
    game.answers.push({ q, correct, given: res.given || '' });
  }

  let gained = 0;
  if (correct) {
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    state.bestStreak = Math.max(state.bestStreak, game.combo);
    if (q.repeat) gained = 4;
    else if (game.hinted) gained = 4;
    else if (game.retried) gained = 8;
    else gained = (q.input === 'mc' ? 8 : 12) + Math.min(game.combo, 5) * 2;
    if (!exam()) {
      sound.correct(game.combo);
      vibrate(20);
      if (game.combo % 5 === 0) confetti(60);
    }
  } else {
    game.combo = 0;
    if (!exam()) {
      sound.wrong();
      vibrate([40, 40, 60]);
      if (game.repeats < MAX_REPEATS && !q.repeat) {
        game.queue.splice(Math.min(game.index + 3, game.queue.length), 0, similarOf(q, scores()));
        game.repeats += 1;
      }
    }
  }
  game.xp += gained;
  state.xp += gained;
  save();
  game.earned.push(...award());

  if (exam()) {
    sound.tick();
    nextQuestion();
    return;
  }

  fiDisable(answerForm, true);
  bind('answerBtn').disabled = true;
  bind('shadeBar').querySelectorAll('button').forEach((b) => { b.disabled = true; });
  if (q.input === 'mc') {
    bind('options').querySelectorAll('.option').forEach((b, i) => {
      b.disabled = true;
      if (q.options[i].correct) b.classList.add('option--right');
    });
    if (chosenBtn && !correct) chosenBtn.classList.add('option--wrong');
  }
  renderDots();
  setText('combo', game.combo >= 2 ? `🔥 ${game.combo}` : '');

  const fb = bind('feedback');
  fb.classList.toggle('feedback--ok', correct);
  fb.classList.toggle('feedback--bad', !correct);
  if (correct) {
    const praise = ['Riktig!', 'Bra!', 'Supert!', 'Sånn ja!', 'Knallbra!', 'Helt rett!', 'Perfekt!'];
    setText('fbTitle', `${praise[Math.floor(Math.random() * praise.length)]} +${gained} XP`);
  } else {
    bind('fbTitle').innerHTML = res.given && q.input !== 'mc' ? `Ikke helt. Du svarte ${math(res.given)}.` : 'Ikke helt.';
  }
  bind('fbAnswer').innerHTML = answerHtml(q);
  const note = bind('fbNote');
  const noteText = correct ? res.note : res.issue;
  note.hidden = !noteText;
  note.innerHTML = noteText ? math(noteText) : '';
  bind('fbSteps').innerHTML = q.steps.map((s) => `<li>${math(s)}</li>`).join('');
  bind('fbDetails').open = !correct;
  fb.hidden = false;
  fb.querySelector('[data-action="next"]').focus({ preventScroll: true });
}

// The right answer, shown as the finished calculation where possible.
function answerHtml(q) {
  if (q.input === 'shade') {
    const k = (q.answer.value.n * q.figure.parts) / q.answer.value.d;
    return `Riktig: fargelegg ${k} av ${q.figure.parts} deler. ${figureSvg({ ...q.figure, shaded: [...Array(k).keys()], cls: 'fig--small', label: `${k} av ${q.figure.parts} deler fargelagt` })}`;
  }
  if (q.expr && / = \?$/.test(q.expr)) return math(q.expr.replace(/ = \?$/, ` = ${q.answerText}`));
  if (q.expr && q.expr.includes('[?/')) return math(q.expr.replace(/\[\?\/(\d+)\]/, q.answerText));
  return `Riktig svar: ${math(q.answerText)}`;
}

function nextQuestion() {
  // Guards against a double tap or Enter + click moving two steps.
  if (!game.answered || game.done) return;
  game.index += 1;
  if (game.index >= game.queue.length) {
    finishRound();
    return;
  }
  showQuestion();
}

function finishRound() {
  game.done = true;
  const len = game.total;
  const stars = starsFor(game.firstTry, len);
  const perfect = game.firstTry === len;
  const pct = Math.round((game.firstTry / len) * 100);
  state.totals.rounds += 1;
  let bonus = stars * 10;
  let title = ['Øv litt til!', 'Bra jobba!', 'Kjempebra!', 'Brøkmester!'][stars];
  if (game.mode === 'test') {
    state.totals.tests += 1;
    state.totals.testBest = Math.max(state.totals.testBest, pct);
    if (pct === 100) state.totals.testPerfect += 1;
    bonus = Math.round(pct / 2);
    if (pct === 100) title = 'Alt riktig! Du er klar for prøven 🎉';
    else if (pct >= 80) title = 'Godt jobbet! Nesten i mål';
    else if (pct >= 50) title = 'På god vei!';
    else title = 'Øv litt mer, så klarer du det!';
  } else if (game.mode === 'mistakes') {
    state.totals.mistakeRounds += 1;
    title = pct >= 70 ? 'Feilene sitter bedre nå! 💪' : 'Fortsett å øve på disse';
  } else if (game.mode === 'sheet') {
    state.totals.sheetRounds += 1;
    state.totals.sheetBest = Math.max(state.totals.sheetBest, pct);
    if (pct === 100) title = 'Hele arket riktig! 🌟';
  } else if (perfect && game.hints === 0) {
    state.totals.perfect += 1;
  }
  game.xp += bonus;
  state.xp += bonus;
  markPlayedToday();
  save();
  game.earned.push(...award());

  setText('resultTitle', title);
  bind('resultStars').innerHTML = game.mode === 'test'
    ? `<span class="result-pct">${pct} %</span>`
    : `${starsHtml(stars)}<span class="sr">${stars} av 3 stjerner</span>`;
  setText('resultScore', `${game.firstTry} av ${len} riktige${game.mode === 'test' ? '' : ' på første forsøk'}`);
  setText('resultXp', `+${game.xp} XP${game.bestCombo >= 3 ? `  ·  Lengste rekke: ${game.bestCombo}` : ''}`);
  const ids = game.mode === 'test' ? TOPICS.map((t) => t.id) : activeTopics();
  const touched = [...new Set(game.answers.map((a) => a.q.topic))].filter((t) => ids.includes(t));
  setText('resultKnown', touched.length
    ? `🎓 ${touched.map((t) => `${topicById(t).title}: ${Math.floor(scoreOf(t))}\u00a0%`).join(' · ')}. Et tema er mestret ved ${MASTERED}\u00a0%.`
    : '');
  bind('resultBadges').innerHTML = badgeList(game.earned);

  const box = bind('resultMistakes');
  const wrong = game.answers.filter((a) => !a.correct);
  box.hidden = !wrong.length;
  box.innerHTML = wrong.length
    ? `<h2>${game.mode === 'test' ? 'Dette ble feil' : 'Se på disse igjen'}</h2><ul class="mistake-list">${wrong.map((a) => `<li>
        ${a.q.expr ? `<p class="muted">${math(a.q.prompt)}</p>` : ''}
        <p>${math(a.q.expr || a.q.prompt)}</p>
        <p>${answerHtml(a.q)}${a.given && a.q.input !== 'mc' ? ` <span class="muted">(du svarte ${math(a.given)})</span>` : ''}</p>
        <details class="steps-box"><summary>Se utregningen</summary><ol class="steps">${a.q.steps.map((s) => `<li>${math(s)}</li>`).join('')}</ol></details>
      </li>`).join('')}</ul>`
    : '';
  bind('resultMistakesLink').hidden = !wrong.length || game.mode === 'mistakes';
  setText('againBtn', game.mode === 'sheet' ? 'Ta arket igjen' : game.mode === 'test' ? 'Ta en ny prøve' : 'Én runde til, med nye oppgaver');
  if (stars >= 2 || pct >= 80) { sound.fanfare(); confetti(); }
  location.hash = '#/resultat';
}

// Hint: multiple choice loses two wrong options; the rest shows the first step.
function useHint() {
  const q = game.q;
  if (!q || game.answered || exam()) return;
  game.hinted = true;
  game.hints += 1;
  bind('hintBtn').disabled = true;
  if (q.input === 'mc') {
    let removed = 0;
    bind('options').querySelectorAll('.option').forEach((b, i) => {
      if (!q.options[i].correct && removed < 2) {
        b.disabled = true;
        b.classList.add('option--gone');
        removed += 1;
      }
    });
  }
  const box = bind('hintBox');
  box.innerHTML = `💡 ${math(q.hint)}`;
  box.hidden = false;
  toast('💡 Hjelp brukt. Riktig svar gir 4 XP nå.');
  focusQuestion();
}

// ---------- rules ----------

function renderRules() {
  bind('rules').innerHTML = RULES.map((r) => {
    const t = topicById(r.topic);
    return `<article class="card tip rule">
      <h2><span aria-hidden="true">${t.icon}</span> ${esc(t.title)}</h2>
      <ul>${r.lines.map((l) => `<li>${math(l)}</li>`).join('')}</ul>
      ${r.figure ? figureSvg({ ...r.figure, cls: 'fig--small', label: 'Sirkel delt i 4, 3 deler fargelagt' }) : ''}
      <p class="rule-example">${math(r.example)}</p>
    </article>`;
  }).join('');
  if (!state.flags.rules) {
    state.flags.rules = true;
    save();
    award();
  }
}

// ---------- badges, style, settings ----------

function renderBadges() {
  setText('badgeCount', `${state.badges.length}/${BADGES.length}`);
  bind('badges').innerHTML = CATEGORIES.map((cat) => {
    const list = BADGES.filter((b) => b.cat === cat);
    const got = list.filter((b) => state.badges.includes(b.id)).length;
    return `<section class="badge-cat"><h2>${esc(cat)} <span class="muted">${got}/${list.length}</span></h2>
      <ul class="badges">${list.map((b) => {
    const p = badgeProgress(b);
    const pct = Math.round((p.value / p.goal) * 100);
    return `<li class="badge ${p.done ? 'badge--got' : ''}">
          <span class="badge-icon" aria-hidden="true">${p.done ? b.icon : '❔'}</span>
          <b>${esc(b.title)}</b><small>${esc(b.desc)}</small>
          ${p.done ? '<span class="sr">Tatt</span>' : `<span class="badge-bar" role="progressbar" aria-label="Fremgang" aria-valuemin="0" aria-valuemax="${p.goal}" aria-valuenow="${p.value}"><span style="width:${pct}%"></span></span>
          <small class="badge-num">${p.value}/${p.goal}</small>`}
        </li>`;
  }).join('')}</ul></section>`;
  }).join('');

  const t = state.totals;
  const pct = t.answered ? Math.round((t.correct / t.answered) * 100) : 0;
  const weak = TOPICS.filter((x) => (state.topicStats[x.id]?.seen || 0) >= 4 && scoreOf(x.id) < 60)
    .sort((a, b) => scoreOf(a.id) - scoreOf(b.id)).slice(0, 3);
  bind('stats').innerHTML = `
    <h2>Statistikk</h2>
    <p>${t.correct} riktige av ${t.answered} svar (${pct} %). ${t.typedCorrect} av dem skrev du selv.</p>
    <p>${t.rounds} runder, ${t.tests} prøver. Beste prøve: ${t.testBest} %. Lengste rekke: ${state.bestStreak}.</p>
    <ul class="topic-progress">${TOPICS.map((x) => `<li><span>${x.icon} ${esc(x.title)}</span><span class="topic-stars">${starsHtml(starsForScore(scoreOf(x.id)))}</span></li>`).join('')}</ul>
    ${weak.length ? `<p>Øv mer på: <b>${weak.map((x) => esc(x.title)).join(', ')}</b>.</p>` : ''}`;
}

function renderStyle() {
  bind('themeList').innerHTML = THEMES.map((item) => {
    const open = item.need(state, themeCtx);
    const selected = state.style.theme === item.id;
    return `<li><button class="style-tile${selected ? ' style-tile--on' : ''}" type="button" data-style="theme" data-id="${item.id}" ${open ? '' : 'disabled'} aria-pressed="${selected}">
      <span class="swatch swatch--${item.id}" aria-hidden="true">${item.icon}</span><b>${esc(item.name)}</b>
      <small>${open ? (selected ? 'Valgt' : 'Trykk for å velge') : `🔒 ${esc(item.req)}`}</small></button></li>`;
  }).join('');
  setText('styleCount', `${THEMES.filter((x) => x.need(state, themeCtx)).length}/${THEMES.length}`);
}

function chooseStyle(id) {
  const item = THEMES.find((x) => x.id === id);
  if (!item || !item.need(state, themeCtx)) return;
  state.style.theme = id;
  state.flags.styled = true;
  save();
  applyStyle();
  award();
  renderStyle();
}

let resetArmed = false;
function renderSettings() {
  document.querySelectorAll('[data-setting]').forEach((input) => {
    input.checked = !!state.settings[input.dataset.setting];
  });
  resetArmed = false;
  $('[data-action="reset"]').textContent = 'Start på nytt (nullstill fremgang)';
}

// ---------- install ----------

let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  document.querySelectorAll('[data-action="install"]').forEach((b) => { b.hidden = false; });
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  document.querySelectorAll('[data-action="install"]').forEach((b) => { b.hidden = true; });
});

// ---------- events ----------

document.addEventListener('click', (ev) => {
  const part = ev.target.closest('.fig--interactive .fig-part');
  if (part) {
    if (current === 'arcadeplay') arcade.handleClick(part);
    else toggleShade(part);
    return;
  }
  const t = ev.target.closest('button');
  if (!t) return;

  if (current === 'arcadeplay' && t.closest('[data-bind="arcBody"]')) {
    arcade.handleClick(t);
    return;
  }
  if (t.matches('.option[data-opt]')) {
    const o = game.q.options[Number(t.dataset.opt)];
    onAnswer(o.correct, { given: o.label || o.aria }, t);
    return;
  }
  if (t.dataset.style) { chooseStyle(t.dataset.id); return; }
  if (t.dataset.topic) {
    state.active = t.dataset.topic;
    save();
    location.hash = '#/';
    return;
  }

  switch (t.dataset.action) {
    case 'start-round':
      if (pendingMode && startGame(pendingMode)) {
        showQuestion();
        location.hash = '#/spill';
      }
      break;
    case 'next': nextQuestion(); break;
    case 'hint': useHint(); break;
    case 'shade-check': submit({ shaded: shadedParts() }); break;
    case 'shade-clear':
      if (game.answered) break;
      bind('figure').querySelectorAll('.fig-part--on').forEach((p) => { p.classList.remove('fig-part--on'); p.setAttribute('aria-pressed', 'false'); });
      updateShadeCount();
      break;
    case 'again':
      if (startGame(game.mode)) {
        showQuestion();
        location.hash = '#/spill';
      } else location.hash = '#/';
      break;
    case 'arc-go': arcade.start(); break;
    case 'install':
      if (installEvent) { installEvent.prompt(); installEvent = null; }
      break;
    case 'reset':
      if (!resetArmed) {
        resetArmed = true;
        t.textContent = 'Sikker? XP, merker og fremgang slettes. Trykk igjen.';
        break;
      }
      reset();
      applyStyle();
      renderSettings();
      toast('Fremgangen er nullstilt.');
      break;
    default:
  }
});

answerForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  submit(fiRead(answerForm));
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.matches('[data-setting]')) {
    state.settings[t.dataset.setting] = t.checked;
    save();
    renderSettings();
  }
});

document.addEventListener('keydown', (ev) => {
  // Figure parts are SVG paths with role=button: Enter and Space toggle them.
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.fig--interactive .fig-part')) {
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.target.matches && ev.target.matches('input, select, textarea')) return;
  const n = Number(ev.key);
  if (!(n >= 1 && n <= 4)) return;
  if (current === 'arcadeplay') { arcade.handleKey(n); return; }
  if (current === 'game') {
    const btn = bind('options').querySelectorAll('.option')[n - 1];
    if (btn && !btn.disabled && !bind('options').hidden) btn.click();
  }
});

// ---------- boot ----------

if (checkBadges().length) save();
route();

// Hook for the automated smoke test only. Turned on by a flag in this browser's storage.
try {
  if (localStorage.getItem('brokmester:test') === '1') window.brokTest = { q: () => game.q, solve };
} catch { /* storage blocked */ }

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
