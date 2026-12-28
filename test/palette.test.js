import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/js/cases.js';
import { TABLES } from '../src/js/schema.js';
import { GUIDE } from '../src/js/guide.js';
import { lex, press, erase, palette, aliases, CLAUSES, COMPARE, FUNCTIONS, WORDS, SYMBOLS } from '../src/js/palette.js';

const plain = (sql) => lex(sql).map((x) => x.t.toLowerCase());
/** Press buttons, in the order the pieces are written. */
function build(sql) {
  const want = plain(sql);
  let s = { text: '', caret: 0 };
  for (const [i, x] of lex(sql).entries()) {
    if (plain(s.text.slice(0, s.caret)).length > i) continue; // an automatic bracket or comma got there first
    s = press(s.text, s.caret, s.caret, x.t);
  }
  return { ...s, want };
}

for (const c of CASES) c.questions.forEach((q, i) => {
  test(`${c.id} Q${i + 1}: can be built with buttons alone`, () => {
    const r = build(q.answer);
    assert.deepEqual(plain(r.text), r.want, r.text);
    const p = palette(c, i), fixed = [...CLAUSES, ...COMPARE, ...FUNCTIONS, ...WORDS, ...SYMBOLS];
    const words = new Set([...fixed, ...p.names, ...p.values, ...p.binds, ...p.codes.flatMap((x) => x[1])]);
    const cols = new Set(Object.values(TABLES).flatMap((t) => t.columns.map((x) => x[0])));
    const known = new Set(p.tables.flatMap((t) => aliases(q.answer, t)));
    for (const x of lex(q.answer)) for (const y of x.k === 'column' ? x.t.split('.') : [x.t]) {
      assert.ok(words.has(y) || cols.has(y.toUpperCase()) || TABLES[y.toUpperCase()] || known.has(y), `no button for ${y}`);
    }
  });
});

test('every new word is explained the first time', () => {
  const quiet = new Set(['=', '(', ')', ',', '*', '.', 'AS', 'WHEN', 'THEN', 'END', 'OVER', 'PARTITION BY', 'START WITH', 'PRIOR', 'LEVEL']);
  for (const c of CASES) c.questions.forEach((q, i) => palette(c, i).fresh.filter((t) => !quiet.has(t)).forEach((t) => assert.ok(GUIDE[t], `${c.id} ${i + 1}: ${t}`)));
});

const pressAll = (...ps) => ps.reduce((s, p) => press(s.text, s.caret, s.caret, p), { text: '', caret: 0 });
test('commas, brackets and line breaks go in by themselves', () => {
  assert.equal(pressAll('SELECT', 'name', 'job_id', 'FROM', 'per_jobs_f_vl', 'WHERE', 'SYSDATE', 'BETWEEN', 'effective_start_date', 'AND', 'effective_end_date', 'AND', 'job_id', '=', '3').text,
    'SELECT name, job_id\nFROM per_jobs_f_vl\nWHERE SYSDATE BETWEEN effective_start_date AND effective_end_date\nAND job_id = 3');
  assert.equal(pressAll('SELECT', 'job_id', 'COUNT', '*', 'SUM', 'job_id', 'FROM', 'per_jobs_f_vl', 'GROUP BY', 'job_id').text, 'SELECT job_id, COUNT(*), SUM(job_id)\nFROM per_jobs_f_vl\nGROUP BY job_id');
  assert.equal(pressAll('SELECT', 'COUNT', 'DISTINCT', 'job_id', 'FROM').text, 'SELECT COUNT(DISTINCT job_id)\nFROM');
  assert.equal(pressAll('FROM', 'per_jobs_f_vl pjf', 'per_all_people_f papf').text, 'FROM per_jobs_f_vl pjf, per_all_people_f papf');
  assert.equal(pressAll('SELECT', 'name', ')').text, 'SELECT name');
});
test('pressing into the middle keeps words apart', () => {
  assert.deepEqual(press('SELECT FROM per_jobs_f_vl', 6, 6, 'name'), { text: 'SELECT name FROM per_jobs_f_vl', caret: 11 });
});
test('delete takes one piece at a time', () => {
  const s = 'SELECT papf.person_number\nFROM per_all_people_f papf';
  assert.equal(erase(s, s.length, s.length).text, 'SELECT papf.person_number\nFROM per_all_people_f');
  assert.equal(erase('SELECT COUNT()', 13, 13).text, 'SELECT');
  assert.equal(erase("WHERE name = 'Cold Store Day'", 29, 29).text, 'WHERE name =');
  assert.deepEqual(erase('', 0, 0), { text: '', caret: 0 });
});
test('aliases are read from the query', () => {
  assert.deepEqual(aliases('SELECT 1 FROM per_all_people_f papf, per_all_people_f AS other WHERE 1 = 1', 'PER_ALL_PEOPLE_F'), ['papf', 'other']);
  assert.deepEqual(aliases('SELECT 1 FROM per_all_people_f WHERE 1 = 1', 'PER_ALL_PEOPLE_F'), ['']);
});
