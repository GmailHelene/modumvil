import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom, mulberry32 } from '../js/rng.js';
import {
  parseFrac, best, forms, simp, plain, parseNum, fmtNum,
} from '../js/frac.js';
import { KINDS, SHEET, TOPICS, TOPIC_KINDS } from '../js/topics.js';
import {
  buildQ, checkAnswer, solve, makeRound, makeTest, makeSheet, makeMistakes, nextScore, levelFor, keyOf,
} from '../js/engine.js';
import { figureSvg, shapesFor } from '../js/figure.js';

setRandom(mulberry32(42));

const MARKUP_OK = (s) => {
  // Every [ has a matching ] and contains a slash.
  const parts = String(s).match(/\[[^\]]*\]/g) || [];
  return parts.every((p) => /^\[(\d+ )?[^\]/ ]+\/[^\]/ ]+\]$/.test(p)) && !/\[[^\]]*$/.test(s);
};

test('parseFrac reads boxes', () => {
  assert.deepEqual(parseFrac({ n: '3', d: '4' }).n, 3);
  assert.equal(parseFrac({ w: '1', n: '2', d: '4' }).n, 6);
  assert.equal(parseFrac({ w: '6' }).intOnly, true);
  assert.equal(parseFrac({ n: '3/4' }).d, 4);
  assert.equal(parseFrac({ n: '3' }).ok, false);
  assert.equal(parseFrac({ n: '3', d: '0' }).ok, false);
  assert.equal(parseFrac({ n: 'x', d: '4' }).ok, false);
  assert.equal(parseFrac({}).ok, false);
});

test('forms and best', () => {
  assert.deepEqual(forms(6, 4), ['[6/4]', '[1 2/4]', '[1 1/2]']);
  assert.equal(best(8, 8), '1');
  assert.equal(best(10, 30), '[1/3]');
  assert.deepEqual(simp(14, 18), { n: 7, d: 9 });
  assert.equal(plain('[2 1/4] + [3/4]'), '2 og 1/4 + 3/4');
  assert.equal(parseNum('7,5'), 7.5);
  assert.equal(parseNum('0.75'), 0.75);
  assert.equal(parseNum('3/4'), null);
  assert.equal(fmtNum(0.1 + 0.2), '0,3');
});

test('every kind builds, solves and rejects wrong answers at every level', () => {
  for (const id of Object.keys(KINDS)) {
    for (const L of [1, 2, 3]) {
      for (let i = 0; i < 150; i += 1) {
        const spec = { kind: id, p: KINDS[id].make(L) };
        const q = buildQ(spec);
        const where = `${id} L${L} ${JSON.stringify(spec.p)}`;
        assert.ok(q.prompt && MARKUP_OK(q.prompt), `prompt ${where}`);
        if (q.expr) assert.ok(MARKUP_OK(q.expr), `expr ${where}: ${q.expr}`);
        assert.ok(q.steps.length && q.steps.every((s) => MARKUP_OK(s)), `steps ${where}: ${q.steps.join(' | ')}`);
        assert.ok(MARKUP_OK(q.answerText), `answerText ${where}`);
        assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(q)), `bad value ${where}`);
        if (q.input === 'mc') {
          assert.equal(q.options.filter((o) => o.correct).length, 1, `one correct ${where}`);
          assert.ok(q.options.length >= 3, `options ${where}`);
          const labels = q.options.map((o) => o.label || o.aria);
          assert.equal(new Set(labels).size, labels.length, `unique options ${where}`);
          continue;
        }
        const raw = solve(q);
        const res = checkAnswer(q, raw);
        assert.equal(res.ok, true, `solve ${where} ${JSON.stringify(raw)} ${JSON.stringify(res)}`);
        if (q.answer.type === 'frac') {
          const v = q.answer.value;
          assert.ok(v.n > 0 && v.d > 0, `positive ${where}`);
          const wrong = checkAnswer(q, { n: String(v.n + 1), d: String(v.d) });
          assert.equal(wrong.ok, false, `wrong rejected ${where}`);
        }
        if (q.answer.type === 'num') {
          assert.equal(checkAnswer(q, { x: String(q.answer.value + 1) }).ok, false, `num wrong ${where}`);
        }
        if (q.answer.type === 'shade') {
          assert.equal(checkAnswer(q, { shaded: raw.shaded + 1 }).ok, false, `shade wrong ${where}`);
        }
      }
    }
  }
});

test('answer forms: issues for right value in wrong form', () => {
  const fk = buildQ({ kind: 'fk_simplest', p: { n: 8, d: 12 } });
  assert.equal(checkAnswer(fk, { n: '2', d: '3' }).ok, true);
  const r = checkAnswer(fk, { n: '4', d: '6' });
  assert.equal(r.ok, false);
  assert.ok(r.issue);
  const u = buildQ({ kind: 'uekte_to_bl', p: { N: 15, d: 6 } });
  assert.equal(checkAnswer(u, { w: '2', n: '3', d: '6' }).ok, true);
  assert.equal(checkAnswer(u, { w: '2', n: '1', d: '2' }).ok, true);
  assert.ok(checkAnswer(u, { n: '15', d: '6' }).issue);
  const b = buildQ({ kind: 'bl_to_uekte', p: { w: 2, n: 2, d: 4, fixed: false } });
  assert.equal(checkAnswer(b, { n: '10', d: '4' }).ok, true);
  assert.equal(checkAnswer(b, { n: '5', d: '2' }).ok, true);
  assert.ok(checkAnswer(b, { w: '2', n: '1', d: '2' }).issue);
  const ut = buildQ({ kind: 'ut_by', p: { n: 3, d: 5, k: 4 } });
  assert.equal(checkAnswer(ut, { n: '12', d: '20' }).ok, true);
  assert.ok(checkAnswer(ut, { n: '6', d: '10' }).issue);
  const add = buildQ({ kind: 'lik_add', p: { a: 3, b: 3, d: 4 } });
  for (const raw of [{ n: '6', d: '4' }, { w: '1', n: '2', d: '4' }, { w: '1', n: '1', d: '2' }, { n: '3', d: '2' }]) {
    assert.equal(checkAnswer(add, raw).ok, true, JSON.stringify(raw));
  }
  const cm = buildQ({ kind: 'ul_common', p: { a: 1, d1: 4, b: 1, d2: 6 } });
  assert.equal(checkAnswer(cm, { x: '12' }).ok, true);
  assert.equal(checkAnswer(cm, { x: '24' }).ok, true);
  assert.equal(checkAnswer(cm, { x: '10' }).ok, false);
  assert.equal(checkAnswer(cm, { x: '' }).ok, null);
});

test('sheet tasks have the answers from the sheet', () => {
  const want = {
    'lik_add:{"a":3,"b":3,"d":4}': [6, 4],
    'ul_add:{"a":2,"d1":12,"b":2,"d2":4}': [8, 12],
    'ul_add:{"a":1,"d1":4,"b":6,"d2":8}': [8, 8],
    'ul_sub:{"a":2,"d1":3,"b":1,"d2":6}': [3, 6],
    'ul_sub:{"a":11,"d1":12,"b":2,"d2":3}': [3, 12],
    'ul_sub:{"a":10,"d1":10,"b":4,"d2":5}': [2, 10],
    'bl_add:{"w1":3,"a":3,"d1":5,"w2":5,"b":4,"d2":5}': [47, 5],
    'bl_add:{"w1":1,"a":6,"d1":18,"w2":9,"b":8,"d2":18}': [194, 18],
    'bl_add:{"w1":1,"a":1,"d1":4,"w2":2,"b":1,"d2":12}': [40, 12],
    'bl_add:{"w1":3,"a":1,"d1":3,"w2":2,"b":4,"d2":6}': [36, 6],
  };
  for (const s of SHEET) {
    const q = buildQ(s);
    assert.equal(checkAnswer(q, solve(q)).ok, true, keyOf(s));
    const w = want[keyOf(s)];
    if (w) assert.deepEqual([q.answer.value.n, q.answer.value.d], w, keyOf(s));
  }
  assert.equal(buildQ(SHEET.find((s) => s.kind === 'hv_unit' && s.p.u === 'L_dL')).answer.value, 7.5);
  assert.equal(buildQ(SHEET.find((s) => s.kind === 'hv_unit' && s.p.u === 'kg_g')).answer.value, 750);
  assert.equal(best(36, 6), '6');
  assert.equal(best(194, 18), '[10 7/9]');
});

test('rounds: length, few multiple choice, all topics covered by the test', () => {
  const all = TOPICS.map((t) => t.id);
  for (let i = 0; i < 50; i += 1) {
    const r = makeRound({ topics: all, length: 12 });
    assert.equal(r.length, 12);
    assert.ok(r.filter((s) => KINDS[s.kind].input === 'mc').length <= 3);
    assert.equal(new Set(r.map(keyOf)).size, 12);
    const one = makeRound({ topics: ['forkort'], length: 12 });
    assert.ok(one.every((s) => KINDS[s.kind].topic === 'forkort'));
  }
  const t = makeTest();
  assert.equal(t.length, 16);
  assert.deepEqual([...new Set(t.map((s) => KINDS[s.kind].topic))], all);
  assert.ok(t.every((s) => KINDS[s.kind].input !== 'mc'));
  assert.equal(makeSheet(all, 14).length, 14);
  assert.equal(makeSheet(['ulik']).length, 6);
  const m = makeMistakes([{ kind: 'lik_add', p: { a: 1, b: 2, d: 5 }, key: 'x' }]);
  assert.equal(m.length, 2);
  for (const id of all) assert.ok(TOPIC_KINDS[id].length >= 2);
});

test('mastery score and levels', () => {
  let s = 0;
  for (let i = 0; i < 10; i += 1) s = nextScore(s, true, false);
  assert.ok(s > 85 && s <= 100);
  assert.ok(nextScore(s, false) < s);
  assert.ok(nextScore(50, true, true) < nextScore(50, true, false));
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(50), 2);
  assert.equal(levelFor(90), 3);
});

test('figures render every shape with the right number of parts', () => {
  for (const parts of [2, 3, 4, 5, 6, 8, 9, 10, 12]) {
    for (const shape of shapesFor(parts)) {
      const svg = figureSvg({ shape, parts, shaded: [0], interactive: true });
      assert.equal((svg.match(/<path /g) || []).length, parts, `${shape} ${parts}`);
      assert.equal((svg.match(/fig-part--on/g) || []).length, 1);
      assert.ok(!/NaN/.test(svg));
    }
  }
});

test('Brøkjakt statements are true exactly when marked right', async () => {
  const { statement } = await import('../js/engine.js');
  const val = (m) => {
    const x = m.match(/^\[(\d+) (\d+)\/(\d+)\]$/);
    if (x) return Number(x[1]) + Number(x[2]) / Number(x[3]);
    const f = m.match(/^\[(\d+)\/(\d+)\]$/);
    if (f) return Number(f[1]) / Number(f[2]);
    return Number(m);
  };
  const truth = (text) => {
    const of = text.match(/^(\[[^\]]+\]) av (\d+) = (-?\d+)$/);
    if (of) return Math.abs(val(of[1]) * Number(of[2]) - Number(of[3])) < 1e-9;
    const m = text.match(/^(.+?) ([=<>]) (.+)$/);
    const sides = m[1].split(' + ');
    const left = sides.reduce((s, t) => s + val(t), 0);
    const right = val(m[3]);
    if (m[2] === '=') return Math.abs(left - right) < 1e-9;
    return m[2] === '>' ? left > right : left < right;
  };
  for (let i = 0; i < 2000; i += 1) {
    const s = statement();
    assert.equal(truth(s.text), s.right, s.text);
    assert.equal(truth(s.fix), true, s.fix);
  }
});
