import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { Engine } from '../src/js/engine.js';
import { compare } from '../src/js/check.js';
import { DIALECT, ONLY_19C } from './dialect.js';

const oracle = JSON.parse(readFileSync(new URL('./oracle-results.json', import.meta.url)));
let engine;
before(async () => { engine = await Engine.create(PGlite); });

test('recorded Oracle results are up to date', () => {
  assert.deepEqual(oracle.map((o) => o.sql), DIALECT, 'run: npm run test:oracle -- --write');
});
for (const o of oracle) {
  test(`same as Oracle: ${o.sql.replace(/\s+/g, ' ').slice(0, 100)}`, async () => {
    let got;
    try { got = await engine.run(o.sql); } catch (e) { got = { error: e.code ?? e.kind, message: e.message }; }
    assert.equal(got.error, o.error, got.message);
    if (!o.error) { const c = compare(got, o); assert.ok(c.ok, c.why); }
  });
}
for (const [sql, code] of ONLY_19C) {
  test(`refused as 19c would: ${sql.slice(0, 80)}`, async () => { await assert.rejects(engine.run(sql), { code }); });
}
test('unsupported syntax is never reported as an Oracle error', async () => {
  for (const sql of ['SELECT MEDIAN(net_pay) FROM xx_payroll_register', 'SELECT * FROM per_jobs_f_vl PIVOT (COUNT(*) FOR name IN (1))', 'DELETE FROM dual']) {
    await assert.rejects(engine.run(sql), { kind: 'unsupported' });
  }
});
