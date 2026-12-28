// Marks an answer by its results, never its wording.
const norm = (v) => {
  if (v === null || v === undefined) return '∅';
  if (typeof v === 'number') return `#${Math.round(v * 1e6) / 1e6}`;
  const s = String(v).trimEnd();
  return /^-?\d+(\.\d+)?$/.test(s) ? `#${Number(s)}` : s;
};
const key = (r) => r.map(norm).join('␟');
const tally = (rows) => rows.reduce((m, r) => m.set(key(r), (m.get(key(r)) || 0) + 1), new Map());

export function compare(got, want, { ordered = false } = {}) {
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (got.columns.length !== want.columns.length) {
    return { ok: false, why: `You brought ${plural(got.columns.length, 'column')}. The question asks for ${want.columns.length}.` };
  }
  const a = tally(got.rows), b = tally(want.rows);
  let hit = 0;
  for (const [k, n] of a) hit += Math.min(n, b.get(k) || 0);
  if (hit === want.rows.length && got.rows.length === want.rows.length) {
    if (ordered && got.rows.some((r, i) => key(r) !== key(want.rows[i]))) return { ok: false, why: 'Every row is right, but the order isn’t.' };
    return { ok: true };
  }
  if (got.rows.length === want.rows.length && hit === 0) {
    const cols = (r) => r.columns.map((_, i) => r.rows.map((x) => norm(x[i])).sort().join('␞')).sort().join('␝');
    if (cols(got) === cols(want)) return { ok: false, why: 'Right facts, wrong column order. Match the order the question gives.' };
  }
  const dup = got.rows.length - a.size;
  let why = got.rows.length === want.rows.length
    ? `The row count is right at ${want.rows.length}, but only ${hit} of them match.`
    : `You have ${plural(got.rows.length, 'row')}; the truth has ${want.rows.length}. ${hit} of yours check out.`;
  if (dup > 0 && got.rows.length > want.rows.length) why += ` ${plural(dup, 'row')} ${dup === 1 ? 'is a repeat' : 'are repeats'}: something in a join is matching more than once.`;
  return { ok: false, why };
}

/** Run an answer on the visible books, then on a second set to catch hard-coding. */
export async function mark(engine, sql, question, binds) {
  const run = (s, dataset) => engine.run(s, { binds: binds[dataset], dataset });
  const got = await run(sql, 'main');
  const first = compare(got, await run(question.answer, 'main'), question);
  if (!first.ok) return { ...first, got };
  let second;
  try { second = compare(await run(sql, 'alt'), await run(question.answer, 'alt'), question); } catch (e) { second = { ok: false, why: e.message }; }
  if (!second.ok) {
    return { ok: false, got, hardcoded: true, why: `It fits these books, but I tried it on another set and it fell over. Something is hard-coded, or it works by luck. On the other set: ${second.why}` };
  }
  return { ok: true, got };
}
