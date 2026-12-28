import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { Engine } from '../src/js/engine.js';
import { CASES } from '../src/js/cases.js';
import { mark } from '../src/js/check.js';

let engine;
before(async () => { engine = await Engine.create(PGlite); });

for (const c of CASES) {
  const binds = Object.fromEntries(['main', 'alt'].map((d) => [d, Object.fromEntries(c.params.map((p) => [p.name, { type: p.type, value: p.values[d] }]))]));
  c.questions.forEach((q, i) => {
    test(`${c.id} Q${i + 1}: model answer passes`, async () => {
      const r = await mark(engine, q.answer, q, binds);
      assert.ok(r.ok, r.why);
      if (q.columns[0] !== 'every column') assert.equal(r.got.columns.length, q.columns.length);
      const alt = await engine.run(q.answer, { binds: binds.alt, dataset: 'alt' });
      assert.ok(r.got.rows.length && (q.named || alt.rows.length), 'answer should not be empty');
      if (process.env.SHOW) console.log(c.id, i + 1, r.got.rows.length, alt.rows.length, JSON.stringify(r.got.rows.slice(0, 20)));
    });
    q.traps.forEach((t, k) => test(`${c.id} Q${i + 1}: trap ${k + 1} is caught`, async () => {
      const r = await mark(engine, t, q, binds);
      assert.equal(r.ok, false);
    }));
  });
}

test('progress keys are unique, and the ones already saved still work', () => {
  const keys = CASES.flatMap((c) => c.questions.map((q, i) => q.key ?? `${c.id}.${i + 1}`));
  assert.equal(new Set(keys).size, keys.length);
  for (const [id, n] of [['ghost', 5], ['report', 6], ['chain', 6], ['locker', 10]]) for (let i = 1; i <= n; i++) assert.ok(keys.includes(`${id}.${i}`), `${id}.${i}`);
});
