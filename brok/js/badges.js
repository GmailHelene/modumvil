// Badges. Each badge is "value reaches goal", so every badge can show a progress bar.
import { state, scoreOf, masteredCount } from './store.js';
import { TOPICS } from './topics.js';
import { MASTERED } from './engine.js';
import { THEMES } from './themes.js';
import { ARCADE_TIERS } from './arcade-data.js';

const B = (cat, id, icon, title, desc, goal, value) => ({ cat, id, icon, title, desc, goal, value });
const tiers = (cat, prefix, icons, titles, goals, descFn, value) => goals.map((g, i) => B(cat, `${prefix}${g}`, icons[i], titles[i], descFn(g), g, value));

export const CATEGORIES = ['Svar', 'Temaer', 'Rekker', 'Prøve', 'Dager', 'Arkade', 'Spesielle'];

export const BADGES = [
  B('Svar', 'forste', '🌱', 'Første brøk', 'Svar riktig for første gang', 1, () => state.totals.correct),
  ...tiers('Svar', 'svar', ['🔟', '🖐️', '💯', '🎖️', '🏆'], ['Ti riktige', 'Femti riktige', 'Hundre riktige', 'Kvart tusen', 'Fem hundre'],
    [10, 50, 100, 250, 500], (g) => `${g} riktige svar til sammen`, () => state.totals.correct),
  ...tiers('Svar', 'skriv', ['✏️', '🖋️', '📜'], ['Regnefant', 'Tallknuser', 'Kalkulator på bein'], [20, 75, 200],
    (g) => `Skriv ${g} riktige svar selv`, () => state.totals.typedCorrect),
  B('Svar', 'farge15', '🖍️', 'Fargeleggeren', 'Fargelegg riktig 15 ganger', 15, () => state.totals.shadeCorrect),
  B('Svar', 'fikset10', '🩹', 'Lærer av feil', 'Få til 10 oppgaver du bommet på før', 10, () => state.totals.fixed),
  ...TOPICS.map((t) => B('Temaer', `tema-${t.id}`, t.icon, t.title, `Mestre temaet «${t.title}»`, MASTERED, () => Math.floor(scoreOf(t.id)))),
  B('Temaer', 'alle', '🎓', 'Brøkprofessor', 'Mestre alle temaene', TOPICS.length, () => masteredCount()),
  ...tiers('Rekker', 'rekke', ['🔥', '🚀', '☄️', '🐉'], ['Fem på rad', 'Ti på rad', 'Tjue på rad', 'Tretti på rad'],
    [5, 10, 20, 30], (g) => `${g} riktige svar på rad`, () => state.bestStreak),
  B('Rekker', 'feilfri', '💎', 'Feilfri', 'Alt riktig på første forsøk i en øverunde', 1, () => state.totals.perfect),
  B('Rekker', 'feilfri5', '👑', 'Perfeksjonist', 'Fem feilfrie øverunder', 5, () => state.totals.perfect),
  B('Prøve', 'test1', '📝', 'Prøvekanin', 'Ta en prøve', 1, () => state.totals.tests),
  B('Prøve', 'test5', '📚', 'Godt forberedt', 'Ta prøven fem ganger', 5, () => state.totals.tests),
  B('Prøve', 'test80', '🥈', 'Klar for prøven', 'Minst 80 % på prøven', 80, () => state.totals.testBest),
  B('Prøve', 'test100', '🥇', 'Alt riktig', '100 % på prøven', 100, () => state.totals.testBest),
  B('Prøve', 'ark1', '📄', 'Leksesjekk', 'Regn oppgavene fra arket', 1, () => state.totals.sheetRounds),
  B('Prøve', 'ark100', '🌟', 'Arket i boks', 'Alt riktig på oppgavene fra arket', 100, () => state.totals.sheetBest),
  B('Prøve', 'feil3', '🧯', 'Feiljeger', 'Øv på «Mine feil» 3 ganger', 3, () => state.totals.mistakeRounds),
  ...tiers('Dager', 'dager', ['📅', '🗓️', '🏵️'], ['To dager', 'Tre dager', 'Fem dager'], [2, 3, 5], (g) => `Øv ${g} dager på rad`, () => state.days.best),
  ...ARCADE_TIERS.flatMap((a) => a.goals.map((g, i) => B('Arkade', `${a.id}${i + 1}`, a.icons[i], `${a.name} ${['bronse', 'sølv', 'gull'][i]}`, a.desc(g), g, () => state.arcade[a.id]?.best || 0))),
  B('Spesielle', 'regler', '📖', 'Lesehest', 'Les huskereglene', 1, () => (state.flags.rules ? 1 : 0)),
  B('Spesielle', 'nattugle', '🦉', 'Nattugle', 'Øv etter klokka ni om kvelden', 1, () => (state.flags.nightOwl ? 1 : 0)),
  B('Spesielle', 'morgenfugl', '🐓', 'Morgenfugl', 'Øv mellom fem og åtte om morgenen', 1, () => (state.flags.earlyBird ? 1 : 0)),
  B('Spesielle', 'stilist', '🎨', 'Stilist', 'Bytt bakgrunn', 1, () => (state.flags.styled ? 1 : 0)),
  B('Spesielle', 'samler', '🖼️', 'Samler', 'Lås opp 5 bakgrunner', 5, () => THEMES.filter((t) => t.need(state, themeCtx)).length),
];

export const themeCtx = { mastered: masteredCount, badges: () => state.badges.length };

const KNOWN = new Set(BADGES.map((b) => b.id));
state.badges = state.badges.filter((id) => KNOWN.has(id));

export function badgeProgress(b) {
  return { value: Math.min(b.value(), b.goal), goal: b.goal, done: state.badges.includes(b.id) };
}

export function checkBadges() {
  const earned = [];
  for (const b of BADGES) {
    if (!state.badges.includes(b.id) && b.value() >= b.goal) {
      state.badges.push(b.id);
      earned.push(b);
    }
  }
  return earned;
}
