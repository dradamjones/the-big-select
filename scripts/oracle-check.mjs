// Runs every model answer, trap and dialect query on a real Oracle Database and
// compares it with the in-browser engine. Needs Oracle Database Free running:
//   docker run -d -p 1521:1521 -e ORACLE_PASSWORD=test gvenzl/oracle-free:23-slim-faststart
// Add --write to refresh test/oracle-results.json.
import { writeFileSync } from 'node:fs';
import oracledb from 'oracledb';
import { PGlite } from '@electric-sql/pglite';
import { Engine } from '../src/js/engine.js';
import { TABLES } from '../src/js/schema.js';
import { buildData } from '../src/js/data.js';
import { CASES } from '../src/js/cases.js';
import { SYSDATE } from '../src/js/prelude.js';
import { compare } from '../src/js/check.js';
import { DIALECT } from '../test/dialect.js';

const password = process.env.ORACLE_PASSWORD || 'test';
const connectString = process.env.ORACLE_CONNECT || 'localhost:1521/FREEPDB1';
const iso = (s) => (s ? new Date(`${s}T00:00:00Z`) : null);
const stamp = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
process.env.TZ = 'UTC';

const admin = await oracledb.getConnection({ user: 'system', password, connectString });
const conns = {};
for (const which of ['main', 'alt']) {
  const user = `BIGSELECT_${which}`.toUpperCase();
  try { await admin.execute(`DROP USER ${user} CASCADE`); } catch { /* first run */ }
  await admin.execute(`CREATE USER ${user} IDENTIFIED BY "big_Select1" QUOTA UNLIMITED ON USERS`);
  await admin.execute(`GRANT CREATE SESSION, CREATE TABLE TO ${user}`);
  const c = conns[which] = await oracledb.getConnection({ user, password: 'big_Select1', connectString });
  const data = buildData(which);
  for (const [t, def] of Object.entries(TABLES)) {
    const type = { n: 'NUMBER', t: 'VARCHAR2(240)', d: 'DATE' };
    await c.execute(`CREATE TABLE ${t} (${def.columns.map((x) => `${x[0]} ${type[x[1]]}`).join(', ')})`);
    await c.executeMany(`INSERT INTO ${t} VALUES (${def.columns.map((_, i) => `:${i + 1}`).join(', ')})`,
      data[t].map((r) => def.columns.map((x) => (x[1] === 'd' ? iso(r[x[0]]) : r[x[0]]))),
      { bindDefs: def.columns.map((x) => ({ n: { type: oracledb.NUMBER }, t: { type: oracledb.STRING, maxSize: 240 }, d: { type: oracledb.DATE } }[x[1]])) });
  }
  await c.commit();
}
await admin.execute(`ALTER SYSTEM SET FIXED_DATE = '${SYSDATE.replace(' ', '-')}' SCOPE = MEMORY`);

async function oracle(sql, { binds = {}, dataset = 'main' } = {}) {
  try {
    const used = Object.fromEntries(Object.entries(binds).filter(([k]) => new RegExp(`:${k}\\b`, 'i').test(sql))
      .map(([k, b]) => [k, b.type === 'date' ? iso(b.value) : b.value]));
    for (const [k, b] of Object.entries(binds)) if (k in used && b.type === 'date') used[k] = { val: used[k], type: oracledb.DATE };
    const r = await conns[dataset].execute(sql, used, { maxRows: 0 });
    return { columns: r.metaData.map((m) => m.name), rows: r.rows.map((row) => row.map((v) => (v instanceof Date ? stamp(v) : v))) };
  } catch (e) { return { error: /ORA-\d+/.exec(e.message)?.[0] ?? e.message, message: e.message.split('\n')[0] }; }
}
const engine = await Engine.create(PGlite);
const local = async (sql, o) => { try { return await engine.run(sql, o); } catch (e) { return { error: e.code ?? e.kind, message: e.message }; } };

let bad = 0, n = 0;
async function same(label, sql, options = {}, ordered = false) {
  n++;
  const [o, p] = [await oracle(sql, options), await local(sql, options)];
  let why = null;
  if (o.error || p.error) { if (o.error !== p.error) why = `Oracle: ${o.message ?? `${o.rows.length} rows`} | game: ${p.message ?? `${p.rows.length} rows`}`; }
  else { const c = compare(p, o, { ordered }); if (!c.ok) why = `${c.why}\n   Oracle ${JSON.stringify(o.rows.slice(0, 3))}\n   game   ${JSON.stringify(p.rows.slice(0, 3))}`; }
  if (why) { bad++; console.log(`DIFFERS ${label}: ${sql.slice(0, 170)}\n   ${why}`); }
  return o;
}
const clock = await oracle('SELECT SYSDATE FROM dual');
if (clock.rows?.[0][0] !== SYSDATE) { console.error('Oracle clock is not fixed:', clock); process.exit(2); }

for (const c of CASES) {
  for (const dataset of ['main', 'alt']) {
    const binds = Object.fromEntries(c.params.map((p) => [p.name, { type: p.type, value: p.values[dataset] }]));
    for (const [i, q] of c.questions.entries()) {
      for (const [k, sql] of [q.answer, ...q.traps].entries()) await same(`${c.id} Q${i + 1} ${k ? `trap ${k}` : 'answer'} (${dataset})`, sql, { binds, dataset });
    }
  }
}
const saved = [];
for (const sql of DIALECT) {
  const o = await same('dialect', sql, {}, /ORDER (SIBLINGS )?BY[^)]*$/i.test(sql));
  saved.push(o.error ? { sql, error: o.error } : { sql, columns: o.columns, rows: o.rows });
}
if (process.argv.includes('--write')) writeFileSync(new URL('../test/oracle-results.json', import.meta.url), `[\n${saved.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`);
console.log(`${n} queries compared with Oracle, ${bad} differ.`);
process.exit(bad ? 1 : 0);
