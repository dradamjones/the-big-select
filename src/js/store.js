// Progress lives in this browser only, with a file export so it can travel.
const KEY = 'the-big-select';
const blank = () => ({ version: 1, solved: {}, drafts: {}, hints: {} });
const isMap = (x) => x && typeof x === 'object' && !Array.isArray(x);

function clean(x) {
  if (!isMap(x) || x.version !== 1) throw new Error('That isn’t a Big Select progress file.');
  const out = blank();
  for (const [k, v] of Object.entries(isMap(x.solved) ? x.solved : {})) if (v === true) out.solved[k] = true;
  for (const [k, v] of Object.entries(isMap(x.drafts) ? x.drafts : {})) if (typeof v === 'string') out.drafts[k] = v;
  for (const [k, v] of Object.entries(isMap(x.hints) ? x.hints : {})) if (Number.isInteger(v)) out.hints[k] = v;
  return out;
}
let state = blank();
try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit, or storage is off */ }

export const store = {
  get: (kind, key) => state[kind][key],
  set(kind, key, value) {
    state[kind][key] = value;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: keep going in memory */ }
  },
  export: () => JSON.stringify(state, null, 2),
  import(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('That isn’t a Big Select progress file.'); }
    state = clean(data);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* as above */ }
  },
};
