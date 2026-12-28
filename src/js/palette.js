// Building a query by pressing buttons: which buttons a question offers, and where each press lands.
// No page code in here, so the tests can press every button.
import { CASES } from './cases.js';
import { TABLES } from './schema.js';

export const CLAUSES = ['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'GROUP BY', 'HAVING', 'ORDER BY'];
export const COMPARE = ['=', '<>', '<', '>', '<=', '>=', 'BETWEEN', 'LIKE', 'IN', 'NOT IN', 'IS NULL', 'IS NOT NULL', 'EXISTS', 'NOT EXISTS', 'SYSDATE'];
export const FUNCTIONS = ['COUNT', 'SUM', 'MIN', 'MAX', 'AVG', 'TRUNC', 'ROUND', 'TO_CHAR', 'TO_DATE', 'NVL', 'UPPER', 'LOWER', 'ADD_MONTHS', 'MONTHS_BETWEEN', 'ROW_NUMBER', 'LAG', 'LISTAGG', 'SYS_CONNECT_BY_PATH'];
export const WORDS = ['DISTINCT', 'AS', 'DESC', 'WITH', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'JOIN', 'LEFT JOIN', 'ON', 'UNION ALL', 'OVER', 'PARTITION BY', 'START WITH', 'CONNECT BY', 'PRIOR', 'LEVEL', 'CONNECT_BY_ROOT', 'CONNECT_BY_ISLEAF'];
export const SYMBOLS = [',', '(', ')', '.', '*', '+', '-', '/', '||', '(+)'];
const KNOWN = new Set([...CLAUSES, ...COMPARE, ...FUNCTIONS, ...WORDS]);
const OTHER_WORDS = new Set(['NOT', 'NULL', 'ASC', 'DATE', 'BY', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'USING', 'UNION', 'MINUS', 'INTERSECT', 'FETCH', 'FIRST', 'ROWS', 'ONLY', 'ROWNUM', 'NOCYCLE']);
const COLUMNS = new Set(Object.values(TABLES).flatMap((t) => t.columns.map((c) => c[0])));

const ALIAS = {
  PER_ALL_PEOPLE_F: 'papf', PER_PERSON_NAMES_F: 'ppnf', PER_PERIODS_OF_SERVICE: 'ppos', PER_ALL_ASSIGNMENTS_M: 'paam', PER_ASSIGNMENT_SUPERVISORS_F: 'pasf',
  HR_ALL_ORGANIZATION_UNITS_F_VL: 'haou', PER_JOBS_F_VL: 'pjf', PER_ORG_TREE_NODE: 'node', FND_TREE_VERSION_VL: 'ftv', XX_PAYROLL_REGISTER: 'reg',
};
// The codes each column can hold, so a filter can be pressed rather than remembered.
const CODES = {
  NAME_TYPE: ['GLOBAL', 'GB'], PERIOD_TYPE: ['E', 'C'], ASSIGNMENT_TYPE: ['E', 'C', 'ET'], ASSIGNMENT_STATUS_TYPE: ['ACTIVE', 'SUSPENDED', 'INACTIVE'],
  PRIMARY_FLAG: ['Y', 'N'], EFFECTIVE_LATEST_CHANGE: ['Y', 'N'], SYSTEM_PERSON_TYPE: ['EMP', 'CWK'], MANAGER_TYPE: ['LINE_MANAGER', 'PROJECT_MANAGER'], STATUS: ['ACTIVE', 'DRAFT'],
};

const PHRASES = [...KNOWN, 'ORDER SIBLINGS BY'].filter((k) => k.includes(' ')).sort((a, b) => b.length - a.length).map((p) => p.replace(/ /g, '\\s+')).join('|');
const LEX = new RegExp(`(\\s+)|(--[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$))|('(?:[^']|'')*'?)|(:\\w+)|(\\d+(?:\\.\\d+)?)|((?:${PHRASES})\\b)|([a-z_][\\w$#]*(?:\\.(?:[a-z_][\\w$#]*|\\*))?)|(\\(\\+\\)|<>|<=|>=|!=|\\|\\||[\\s\\S])`, 'gi');

/** Split SQL into pieces: { t: text, k: kind, at: position }. */
export function lex(sql) {
  const out = [];
  for (const m of sql.matchAll(LEX)) {
    const [text, space, comment, string, bind, number, phrase, word] = m;
    if (space || comment) continue;
    const up = text.toUpperCase().replace(/\s+/g, ' ');
    let k = 'symbol';
    if (string) k = 'string'; else if (bind) k = 'bind'; else if (number) k = 'number'; else if (phrase) k = 'word';
    else if (word) k = FUNCTIONS.includes(up) ? 'function' : KNOWN.has(up) || OTHER_WORDS.has(up) ? 'word' : TABLES[up] ? 'table' : COLUMNS.has(up.split('.').pop()) || text.includes('.') ? 'column' : 'name';
    out.push({ t: k === 'word' || k === 'function' ? up : text, k, at: m.index, end: m.index + text.length });
  }
  return out;
}

/** The aliases a query gives a table. An empty string means it was used without one. */
export function aliases(sql, table) {
  const ts = lex(sql), out = [];
  ts.forEach((x, i) => {
    if (x.k !== 'table' || x.t.toUpperCase() !== table) return;
    const n = ts[i + 1]?.t === 'AS' ? ts[i + 2] : ts[i + 1];
    const a = n && (n.k === 'name' || n.k === 'column') && !n.t.includes('.') ? n.t : '';
    if (!out.includes(a)) out.push(a);
  });
  return out;
}
export const defaultAlias = (table) => ALIAS[table];

/* ---------- pressing a button ---------- */

const INDENTED = new Set(['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'GROUP BY', 'HAVING', 'ORDER BY', 'START WITH', 'CONNECT BY', 'UNION ALL', 'JOIN', 'LEFT JOIN']);
const BRACKETED = new Set(['IN', 'NOT IN', 'EXISTS', 'NOT EXISTS', 'OVER']);
const ONE_ARGUMENT = new Set(['COUNT', 'SUM', 'MIN', 'MAX', 'AVG', 'TRUNC', 'UPPER', 'LOWER']);
const LISTS = new Set(['SELECT', 'GROUP BY', 'ORDER BY', 'PARTITION BY', 'FROM']);

// The brackets still open at the end of these pieces, innermost last, with the clause each one is in.
function levels(ts) {
  const stack = [{ clause: null, condition: null, from: 0 }];
  ts.forEach((x, i) => {
    const top = stack.at(-1);
    if (x.t === '(') stack.push({ clause: null, condition: null, from: i + 1, at: x.at, opener: ts[i - 1] });
    else if (x.t === ')') { if (stack.length > 1) stack.pop(); }
    else if (x.k === 'word') {
      if (LISTS.has(x.t) || ['WHERE', 'HAVING', 'ON', 'WITH', 'START WITH', 'CONNECT BY'].includes(x.t)) { top.clause = x.t; top.condition = null; }
      if (x.t === 'SELECT') top.query = true;
      if (x.t === 'BETWEEN' || x.t === 'AND' || x.t === 'OR') top.condition = x.t;
    }
  });
  return stack;
}
const isStar = (ts, i) => ts[i]?.t === '*' && ['SELECT', 'DISTINCT', ',', '('].includes(ts[i - 1]?.t);
const isOperand = (ts, i) => { const x = ts[i]; return !!x && (['column', 'name', 'string', 'bind', 'number', 'table'].includes(x.k) || [')', 'SYSDATE', 'END', 'DESC', 'ASC', 'LEVEL'].includes(x.t) || isStar(ts, i)); };

/** Put a piece in at the caret, with its own spacing, line breaks and commas. Returns { text, caret }. */
export function press(text, start, end, piece) {
  const before = text.slice(0, start), after = text.slice(end);
  const ts = lex(before), last = ts.at(-1), stack = levels(ts), top = stack.at(-1);
  const p = lex(piece), first = p[0], word = first.k === 'word' ? first.t : null;
  const done = (b, a = after) => ({ text: b + a, caret: b.length });

  if (piece === ')') {
    const next = /^\s*\)/.exec(after);
    if (next) return done(before + next[0], after.slice(next[0].length));
    if (stack.length === 1) return done(before);
  }
  let lead = '';
  const touching = !last || /\s$/.test(before);
  if (word && INDENTED.has(word) && last && last.t !== '(' && (stack.length === 1 || top.query) && !(word === 'AND' && top.condition === 'BETWEEN')) {
    const col = stack.length === 1 ? 0 : top.at + 1 - (before.lastIndexOf('\n', top.at) + 1);
    return done(`${before.trimEnd()}\n${' '.repeat(col)}${piece}`, after && !/^[\s),]/.test(after) ? ` ${after}` : after);
  }
  const operand = first.k === 'function' || ['column', 'string', 'bind', 'number', 'table'].includes(first.k) || ['SYSDATE', 'CASE', 'LEVEL', 'CONNECT_BY_ROOT'].includes(word);
  const listed = top.clause === 'FROM' ? first.k === 'table' : top.clause ? LISTS.has(top.clause) && first.k !== 'table' : stack.length > 1 && !!top.opener;
  if (operand && listed && isOperand(ts, ts.length - 1)) lead = touching ? '' : ', ';
  else if (!touching && !['(', '.'].includes(last.t) && ![',', ')', '.', '(+)'].includes(piece) && !(piece === '(' && last.k === 'function')) lead = ' ';

  if (first.k === 'function' && p.length === 1 || BRACKETED.has(word)) {
    const b = `${before}${lead}${piece}${first.k === 'function' ? '' : ' '}(`;
    return done(b, `)${after && !/^[\s),]/.test(after) ? ' ' : ''}${after}`);
  }
  const b = `${before}${lead}${piece}`;
  if (piece === '(') return done(b, `)${after}`);
  // COUNT(*) and friends are finished after one thing, so step out of the bracket
  const inside = ts.slice(top.from);
  if ((operand && word !== 'CASE' || piece === '*' || piece.endsWith('.*')) && stack.length > 1 && ONE_ARGUMENT.has(top.opener?.t) && after.startsWith(')') && (inside.length === 0 || inside.length === 1 && inside[0].t === 'DISTINCT')) return done(`${b})`, after.slice(1));
  return done(b, after && !/^[\s),.]/.test(after) && ![' ', '.'].includes(piece) ? ` ${after}` : after);
}

/** Take away the piece before the caret, or whatever is selected. */
export function erase(text, start, end) {
  if (start !== end) return { text: text.slice(0, start) + text.slice(end), caret: start };
  const last = lex(text.slice(0, start)).at(-1);
  if (!last) return { text: text.slice(start), caret: 0 };
  let b = text.slice(0, last.at), a = text.slice(start);
  if (last.t === '(' && a.startsWith(')')) { a = a.slice(1); const f = lex(b).at(-1); if (f && (f.k === 'function' || BRACKETED.has(f.t))) b = b.slice(0, f.at); }
  b = b.trimEnd();
  return { text: b + a, caret: b.length };
}

/* ---------- which buttons a question offers ---------- */

const ORDER = [...CLAUSES, ...COMPARE, ...FUNCTIONS, ...WORDS, ...SYMBOLS];
const used = (q) => {
  const ts = lex(q.answer), s = new Set(ts.filter((x) => ORDER.includes(x.t)).map((x) => x.t));
  if (ts.some((x) => x.k === 'bind')) s.add(':');
  if (new Set(ts.filter((x) => x.k === 'table').map((x) => x.t.toUpperCase())).size > 1) s.add('two tables');
  if (/\bFROM\s*\(\s*SELECT/i.test(q.answer)) s.add('query in FROM');
  if (/=\s*\(\s*SELECT/i.test(q.answer)) s.add('query as a value');
  if (Object.keys(TABLES).some((t) => aliases(q.answer, t).filter(Boolean).length > 1)) s.add('table twice');
  return s;
};

export function palette(c, qi) {
  const q = c.questions[qi], ts = lex(q.answer);
  const seen = new Set();
  for (const x of CASES.slice(0, CASES.indexOf(c) + 1)) for (const [i, y] of x.questions.entries()) if (x !== c || i < qi) used(y).forEach((t) => seen.add(t));
  const now = used(q), fresh = [...now].filter((t) => !seen.has(t));
  now.forEach((t) => seen.add(t));
  const upper = (x) => x.t.toUpperCase();
  const mine = [...new Set(ts.filter((x) => x.k === 'table').map(upper))];
  const aliased = mine.some((t) => aliases(q.answer, t).some(Boolean));
  const known = new Set(mine.flatMap((t) => aliases(q.answer, t)).filter((a) => Object.values(ALIAS).includes(a)));
  // names the player makes up: aliases, WITH names, column headings
  const names = [...new Set(ts.flatMap((x) => (x.k === 'name' ? [x.t] : x.k === 'column' && x.t.includes('.') ? x.t.split('.').filter((y) => y !== '*' && !COLUMNS.has(y.toUpperCase())) : [])))].filter((n) => !known.has(n));
  const codes = mine.flatMap((t) => TABLES[t].columns.map((x) => x[0])).filter((x, i, a) => CODES[x] && a.indexOf(x) === i).map((x) => [x, CODES[x].map((v) => `'${v}'`)]);
  const coded = new Set(codes.flatMap((x) => x[1]));
  const values = [...new Set(ts.filter((x) => ['string', 'number'].includes(x.k)).map((x) => x.t))].filter((v) => !coded.has(v));
  return { seen, fresh, tables: mine, others: Object.keys(TABLES).filter((t) => !mine.includes(t)), aliased, names, codes, values, binds: [...new Set(ts.filter((x) => x.k === 'bind').map((x) => x.t))] };
}
