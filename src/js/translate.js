// Oracle SQL -> Postgres SQL, for the subset used in BI Publisher data models.
// It works on a token tree rather than a full parse, and refuses what it cannot
// translate faithfully: an OraError of kind 'unsupported' means "the game can't
// run this", never "your SQL is wrong".

export class OraError extends Error {
  constructor(code, message, kind = 'oracle') {
    super(code ? `${code}: ${message}` : message);
    this.code = code;
    this.kind = kind;
  }
}
const unsupported = (what, tip = '') =>
  new OraError(null, `${what} isn't supported in this game, though Oracle may well run it.${tip ? ' ' + tip : ''}`, 'unsupported');

/* ---------- tokens ---------- */

const OPS = ['(+)', '<>', '!=', '^=', '<=', '>=', '||', '::', '=>'];

export function tokenise(sql) {
  const out = [];
  let i = 0;
  let sp = false;
  const push = (t, v, extra) => { out.push({ t, v, sp, ...extra }); sp = false; };
  while (i < sql.length) {
    const c = sql[i];
    if (/\s/.test(c)) { i++; sp = true; continue; }
    if (sql.startsWith('--', i)) {
      const n = sql.indexOf('\n', i);
      i = n < 0 ? sql.length : n; sp = true; continue;
    }
    if (sql.startsWith('/*', i)) {
      const n = sql.indexOf('*/', i + 2);
      if (n < 0) throw new OraError('ORA-01742', 'comment not terminated properly');
      i = n + 2; sp = true; continue;
    }
    const q = /^n?q'(.)/is.exec(sql.slice(i, i + 4));
    if (q) {
      const close = ({ '[': ']', '(': ')', '{': '}', '<': '>' })[q[1]] || q[1];
      const start = i + q[0].length;
      const n = sql.indexOf(close + "'", start);
      if (n < 0) throw new OraError('ORA-01756', 'quoted string not properly terminated');
      push('str', sql.slice(start, n)); i = n + 2; continue;
    }
    if (c === "'") {
      let j = i + 1, s = '';
      for (;;) {
        if (j >= sql.length) throw new OraError('ORA-01756', 'quoted string not properly terminated');
        if (sql[j] === "'") { if (sql[j + 1] === "'") { s += "'"; j += 2; continue; } break; }
        s += sql[j++];
      }
      push('str', s); i = j + 1; continue;
    }
    if (c === '"') {
      const n = sql.indexOf('"', i + 1);
      if (n < 0) throw new OraError('ORA-01740', 'missing double quote in identifier');
      push('qid', sql.slice(i + 1, n)); i = n + 1; continue;
    }
    let m;
    const rest = sql.slice(i, i + 200);
    if ((m = /^:([a-z][\w$#]*)/i.exec(rest))) { push('bind', m[1].toUpperCase()); i += m[0].length; continue; }
    if ((m = /^(\d+(\.\d+)?|\.\d+)(e[+-]?\d+)?/i.exec(rest))) { push('num', m[0]); i += m[0].length; continue; }
    if ((m = /^[a-z][\w$#]*/i.exec(rest))) { push('id', m[0].toUpperCase()); i += m[0].length; continue; }
    if ((m = /^\(\s*\+\s*\)/.exec(rest))) { push('op', '(+)'); i += m[0].length; continue; }
    const op = OPS.find((o) => sql.startsWith(o, i));
    if (op) { push('op', op === '^=' ? '<>' : op); i += op.length; continue; }
    if ('+-*/=<>(),.;%'.includes(c)) { push('op', c); i++; continue; }
    throw new OraError('ORA-00911', `invalid character "${c}"`);
  }
  return out;
}

function tree(tokens) {
  const root = [];
  const stack = [root];
  for (const t of tokens) {
    if (t.t === 'op' && t.v === '(') {
      const g = { t: 'grp', kids: [], sp: t.sp };
      stack.at(-1).push(g); stack.push(g.kids);
    } else if (t.t === 'op' && t.v === ')') {
      if (stack.length === 1) throw new OraError('ORA-00933', 'SQL command not properly ended (unmatched closing bracket)');
      stack.pop();
    } else stack.at(-1).push(t);
  }
  if (stack.length > 1) throw new OraError('ORA-00907', 'missing right parenthesis');
  return root;
}

/* ---------- helpers ---------- */

const isId = (t, ...names) => !!t && t.t === 'id' && (names.length === 0 || names.includes(t.v));
const isOp = (t, v) => !!t && t.t === 'op' && t.v === v;
const id = (v) => ({ t: 'id', v, sp: true });
const op = (v) => ({ t: 'op', v, sp: true });
const num = (v) => ({ t: 'num', v: String(v), sp: true });
const raw = (v) => ({ t: 'raw', v, sp: true });
const grp = (kids) => ({ t: 'grp', kids, sp: true });
const clone = (ns) => ns.map((n) => (n.t === 'grp' ? { ...n, kids: clone(n.kids) } : { ...n }));
const isQuery = (g) => g?.t === 'grp' && isId(g.kids[0], 'SELECT', 'WITH');
const nameOf = (t) => (t.t === 'id' || t.t === 'qid' ? t.v : null);

function split(nodes, pred) {
  const parts = [[]];
  for (const n of nodes) (pred(n) ? parts.push([]) : parts.at(-1).push(n));
  return parts;
}
const commas = (nodes) => split(nodes, (n) => isOp(n, ','));

// AND-separated conditions, leaving BETWEEN ... AND and CASE ... END whole.
function conjuncts(nodes) {
  const parts = [[]];
  let cases = 0, between = 0;
  for (const n of nodes) {
    if (isId(n, 'CASE')) cases++;
    if (isId(n, 'END')) cases--;
    if (!cases) {
      if (isId(n, 'OR')) return [nodes];
      if (isId(n, 'BETWEEN')) between++;
      else if (isId(n, 'AND')) {
        if (between) between--;
        else { parts.push([]); continue; }
      }
    }
    parts.at(-1).push(n);
  }
  return parts.filter((p) => p.length);
}
const joinAnd = (parts) => parts.flatMap((p, i) => (i ? [id('AND'), ...p] : p));

function some(nodes, pred, intoQueries = true) {
  return nodes.some((n, i) => pred(n, i, nodes) ||
    (n.t === 'grp' && (intoQueries || !isQuery(n)) && some(n.kids, pred, intoQueries)));
}

/* ---------- printing ---------- */

const quote = (s) => `'${s.replace(/'/g, "''")}'`;
export function print(nodes) {
  let s = '';
  for (const n of nodes) {
    const txt = n.t === 'grp' ? `(${print(n.kids)})`
      : n.t === 'str' ? (n.v === '' ? 'NULL::text' : quote(n.v))
        : n.t === 'qid' ? `"${n.v === n.v.toUpperCase() ? n.v.toLowerCase() : n.v}"`
          : n.t === 'id' ? n.v.toLowerCase()
            : n.v;
    s += (n.sp || (s && /[\w'"]$/.test(s) && /^[\w'"]/.test(txt)) ? ' ' : '') + txt;
  }
  return s.trim();
}

/* ---------- query blocks ---------- */

const NOT_ORACLE = {
  LIMIT: ['ORA-00933', 'SQL command not properly ended (Oracle has no LIMIT: use FETCH FIRST n ROWS ONLY)'],
  ILIKE: ['ORA-00920', 'invalid relational operator (Oracle has no ILIKE: use UPPER(col) LIKE ...)'],
  RECURSIVE: ['ORA-00905', 'missing keyword (Oracle recursive WITH has no RECURSIVE keyword)'],
  EXCEPT: ['ORA-00933', 'SQL command not properly ended (in Oracle 19c, which Fusion uses, it is MINUS)'],
  STRING_AGG: ['ORA-00904', '"STRING_AGG": invalid identifier (in Oracle it is LISTAGG)'],
};
const NOT_HERE = new Set(['PIVOT', 'UNPIVOT', 'MODEL', 'MATCH_RECOGNIZE', 'XMLAGG', 'XMLELEMENT', 'XMLTABLE', 'JSON_TABLE',
  'CROSS_APPLY', 'RATIO_TO_REPORT', 'MEDIAN', 'WM_CONCAT', 'SYS_CONTEXT', 'ROWID', 'SAMPLE', 'SYSTIMESTAMP',
  'CURRENT_DATE', 'CURRENT_TIMESTAMP', 'NEXT_DAY', 'TO_TIMESTAMP', 'NUMTODSINTERVAL', 'NUMTOYMINTERVAL', 'CONNECT_BY_ISCYCLE', 'APPLY']);
const DML = new Set(['INSERT', 'UPDATE', 'DELETE', 'MERGE', 'CREATE', 'DROP', 'ALTER', 'TRUNCATE', 'GRANT', 'BEGIN', 'DECLARE']);

class Translator {
  constructor({ binds = {}, columns = {} }) {
    this.binds = binds;
    this.columns = columns; // TABLE -> Set(COLUMN)
    this.allColumns = new Set(Object.values(columns).flatMap((s) => [...s]));
    this.n = 0;
  }

  /* A query: [WITH ...] block {setop block} [ORDER BY ...] */
  query(nodes, ctes = {}) {
    let i = 0;
    const out = [];
    if (isId(nodes[0], 'WITH')) {
      out.push(id('WITH'), id('RECURSIVE'));
      i = 1;
      for (;;) {
        const name = nodes[i];
        if (!name || !nameOf(name)) throw new OraError('ORA-00903', 'invalid table name in WITH clause');
        out.push(name); i++;
        if (nodes[i]?.t === 'grp' && isId(nodes[i + 1], 'AS')) out.push(nodes[i++]);
        if (!isId(nodes[i], 'AS')) throw new OraError('ORA-00905', 'missing keyword (expected AS in WITH clause)');
        out.push(nodes[i++]);
        if (nodes[i]?.t !== 'grp') throw new OraError('ORA-00906', 'missing left parenthesis');
        out.push(grp(this.query(nodes[i++].kids, ctes)));
        while (nodes[i] && !isOp(nodes[i], ',') && !isId(nodes[i], 'SELECT')) {
          if (isId(nodes[i], 'CYCLE', 'SEARCH')) throw unsupported('A SEARCH or CYCLE clause');
          if (nodes[i].t === 'grp') break;
          throw new OraError('ORA-00928', 'missing SELECT keyword');
        }
        if (isOp(nodes[i], ',')) { out.push(nodes[i++]); continue; }
        break;
      }
    }
    const body = nodes.slice(i);
    if (!body.length) throw new OraError('ORA-00928', 'missing SELECT keyword');
    const ops = [];
    const blocks = split(body, (n) => {
      if (!isId(n, 'UNION', 'MINUS', 'INTERSECT')) return false;
      ops.push(n); return true;
    });
    blocks.forEach((b, k) => {
      if (k) {
        out.push(ops[k - 1].v === 'MINUS' ? id('EXCEPT') : ops[k - 1]);
        if (isId(b[0], 'ALL')) out.push(b.shift());
      }
      let tail = [];
      if (blocks.length > 1 && k === blocks.length - 1) {
        const o = b.findIndex((n, x) => isId(n, 'ORDER') && isId(b[x + 1], 'BY'));
        if (o >= 0) { tail = this.expr(b.slice(o)); b = b.slice(0, o); }
      }
      if (b.length === 1 && isQuery(b[0])) out.push(grp(this.query(b[0].kids)));
      else out.push(...this.block(b));
      out.push(...tail);
    });
    return out;
  }

  clauses(nodes) {
    if (!isId(nodes[0], 'SELECT')) throw new OraError('ORA-00928', 'missing SELECT keyword');
    const c = { select: [], from: null, where: null, start: null, connect: null, group: null, having: null, order: null, siblings: null, fetch: null };
    let cur = 'select';
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i], nx = nodes[i + 1];
      const go = (k, skip = 0) => {
        if (c[k]) throw new OraError('ORA-00933', 'SQL command not properly ended (clause repeated)');
        c[k] = []; cur = k; i += skip;
      };
      if (isId(n, 'FROM')) go('from');
      else if (isId(n, 'WHERE')) go('where');
      else if (isId(n, 'START') && isId(nx, 'WITH')) go('start', 1);
      else if (isId(n, 'CONNECT') && isId(nx, 'BY')) go('connect', 1);
      else if (isId(n, 'GROUP') && isId(nx, 'BY')) go('group', 1);
      else if (isId(n, 'HAVING')) go('having');
      else if (isId(n, 'ORDER') && isId(nx, 'SIBLINGS')) go('siblings', 2);
      else if (isId(n, 'ORDER') && isId(nx, 'BY')) go('order', 1);
      else if (isId(n, 'FETCH', 'OFFSET') && cur !== 'select' && !c.fetch) { go('fetch'); c.fetch.push(n); }
      else c[cur].push(n);
    }
    for (const k of ['from', 'where', 'start', 'connect', 'group', 'having', 'order', 'siblings']) {
      if (c[k] && !c[k].length) throw new OraError('ORA-00936', `missing expression after ${k.toUpperCase()}`);
    }
    return c;
  }

  block(nodes) {
    const c = this.clauses(clone(nodes));
    if (!c.from) throw new OraError('ORA-00923', 'FROM keyword not found where expected (try FROM DUAL)');
    if (c.start && !c.connect) throw new OraError('ORA-01788', 'CONNECT BY clause required in this query block');
    this.checkSelect(c);
    if (c.connect) return this.hierarchy(c);
    if (c.siblings) throw new OraError('ORA-30929', 'ORDER SIBLINGS BY clause not allowed here');
    const limit = this.rownum(c);
    this.outerJoins(c);
    return this.assemble(c, limit);
  }

  assemble(c, limit) {
    const out = [id('SELECT'), ...this.expr(c.select), id('FROM'), ...this.from(c.from)];
    if (c.where?.length) out.push(id('WHERE'), ...this.expr(c.where));
    if (c.group) out.push(id('GROUP'), id('BY'), ...this.expr(c.group));
    if (c.having) out.push(id('HAVING'), ...this.expr(c.having));
    if (c.order) out.push(id('ORDER'), id('BY'), ...this.expr(c.order));
    if (limit) out.push(id('LIMIT'), ...limit);
    if (c.fetch) {
      if (some(c.fetch, (n) => isId(n, 'PERCENT'))) throw unsupported('FETCH ... PERCENT');
      out.push(...this.expr(c.fetch));
    }
    return out;
  }

  /* Things Postgres would let through and Oracle 19c would not; and implicit aliases. */
  checkSelect(c) {
    let items = commas(c.select);
    if (isId(items[0][0], 'DISTINCT', 'UNIQUE', 'ALL')) {
      if (isId(items[0][0], 'UNIQUE')) items[0][0] = id('DISTINCT');
      if (isId(items[0][1], 'ON') && items[0][2]?.t === 'grp') throw new OraError('ORA-00936', 'missing expression (Oracle has no DISTINCT ON)');
    }
    const aliases = new Map();
    items = items.map((it) => {
      const body = isId(it[0], 'DISTINCT', 'ALL') ? it.slice(1) : it;
      if (!body.length) throw new OraError('ORA-00936', 'missing expression in the SELECT list');
      if (body.length === 1 && isOp(body[0], '*') && items.length > 1) {
        throw new OraError('ORA-00923', 'FROM keyword not found where expected (qualify the star, e.g. papf.*, when selecting other columns too)');
      }
      const last = it.at(-1), prev = it.at(-2);
      if (it.length > 1 && nameOf(last)) {
        if (isId(prev, 'AS')) aliases.set(last.v, body);
        else if (!isId(last, 'END', 'NULL') && !isId(it.at(-3), 'INTERVAL') && !isId(prev, 'DISTINCT', 'ALL', 'PRIOR', 'CONNECT_BY_ROOT', 'NOT', 'IS') &&
          (['id', 'qid', 'num', 'str', 'grp', 'bind'].includes(prev.t))) {
          aliases.set(last.v, body);
          return [...it.slice(0, -1), id('AS'), last];
        }
      }
      return it;
    });
    c.select = items.flatMap((it, i) => (i ? [op(','), ...it] : it));
    for (const g of c.group ? commas(c.group) : []) {
      if (g.length !== 1) continue;
      if (g[0].t === 'num') throw new OraError('ORA-00979', 'not a GROUP BY expression (Oracle 19c does not group by column position)');
      const a = nameOf(g[0]) && aliases.get(g[0].v);
      if (a && !this.allColumns.has(g[0].v)) {
        const src = a.filter((n) => !isId(n, 'AS'));
        if (src.at(-1) === undefined || nameOf(src.at(-2) || {}) !== g[0].v) {
          const derived = c.from.some((n) => n.t === 'grp') || c.from.some((n) => nameOf(n) && !this.columns[n.v]);
          if (!derived) throw new OraError('ORA-00904', `"${g[0].v}": invalid identifier (GROUP BY cannot use a SELECT alias)`);
        }
      }
    }
  }

  /* ROWNUM is numbered before ORDER BY, so a filter becomes LIMIT only when nothing sorts or groups. */
  rownum(c) {
    const has = (ns) => ns && some(ns, (n) => isId(n, 'ROWNUM'), false);
    if (!c.where || !has(c.where)) return null;
    const keep = [];
    let limit = null;
    for (const p of conjuncts(c.where)) {
      if (!has(p)) { keep.push(p); continue; }
      if (!isId(p[0], 'ROWNUM') || p.length !== 3 || limit) throw unsupported('That ROWNUM condition', 'Use ROWNUM <= n, or ROW_NUMBER().');
      const n = p[2];
      if (isOp(p[1], '<=')) limit = [n];
      else if (isOp(p[1], '<')) limit = [grp([n, op('-'), num(1)])];
      else if (isOp(p[1], '=')) limit = [n.v === '1' ? num(1) : num(0)];
      else limit = [num(0)]; // ROWNUM > n is never true in Oracle
    }
    if (c.order || c.group || some(c.select, (n, i, a) => isId(n, 'COUNT', 'SUM', 'MIN', 'MAX', 'AVG') && a[i + 1]?.t === 'grp', false)) {
      throw unsupported('ROWNUM alongside ORDER BY or grouping', 'Oracle numbers the rows before it sorts them, which is rarely what you want: sort in an inline view and put ROWNUM outside it.');
    }
    c.where = joinAnd(keep);
    return limit;
  }

  /* FROM items as [{alias, table, nodes}] when they are comma separated. */
  items(from) {
    return commas(from).map((nodes) => {
      if (!nodes.length) throw new OraError('ORA-00903', 'invalid table name');
      const last = nodes.at(-1);
      let k = 0;
      if (nodes[0].t !== 'grp') while (isOp(nodes[k + 1], '.')) k += 2;
      const table = nodes[k].t === 'grp' ? null : nameOf(nodes[k]);
      return { nodes, table, alias: nameOf(last) || table, src: nodes.slice(0, k + 1) };
    });
  }

  aliasesIn(nodes, items) {
    const found = new Set();
    const known = new Map(items.map((i) => [i.alias, i]));
    some(nodes, (n, i, a) => {
      if (!nameOf(n)) return false;
      if (isOp(a[i + 1], '.') && known.has(n.v)) found.add(n.v);
      else if (!isOp(a[i - 1], '.') && !isOp(a[i + 1], '.')) {
        const owners = items.filter((it) => this.columns[it.table]?.has(n.v));
        if (owners.length === 1) found.add(owners[0].alias);
      }
      return false;
    });
    return found;
  }

  outerJoins(c) {
    const plus = (ns) => some(ns, (n) => isOp(n, '(+)'), false);
    if (plus(c.select)) throw new OraError('ORA-30563', 'outer join operator (+) is not allowed here');
    if (!c.where || !plus(c.where)) return;
    if (some(c.from, (n) => isId(n, 'JOIN'), false)) throw new OraError('ORA-25156', 'old style outer join (+) cannot be used with ANSI joins');
    const items = this.items(c.from);
    const keep = [];
    const on = new Map();
    for (const p of conjuncts(c.where)) {
      if (!plus(p)) { keep.push(p); continue; }
      if (some(p, (n) => isId(n, 'OR'), false)) throw unsupported('(+) inside an OR', 'Older Oracle versions refuse it with ORA-01719 as well. Use LEFT JOIN ... ON.');
      const marked = new Set();
      const mark = (ns) => ns.forEach((n, i) => {
        if (n.t === 'grp' && !isQuery(n)) mark(n.kids);
        if (!isOp(n, '(+)')) return;
        const col = ns[i - 1];
        if (!col || !nameOf(col)) throw new OraError('ORA-00936', 'missing expression ((+) goes straight after a column)');
        if (isOp(ns[i - 2], '.')) marked.add(ns[i - 3].v);
        else {
          const own = items.filter((it) => this.columns[it.table]?.has(col.v));
          if (own.length !== 1) throw unsupported('(+) on an unqualified column', 'Prefix the column with its table alias.');
          marked.add(own[0].alias);
        }
      });
      mark(p);
      if (marked.size > 1) throw new OraError('ORA-01468', 'a predicate may reference only one outer-joined table');
      const target = [...marked][0];
      const strip = (ns) => ns.filter((n) => !isOp(n, '(+)')).map((n) => (n.t === 'grp' && !isQuery(n) ? { ...n, kids: strip(n.kids) } : n));
      const bare = strip(p);
      // Oracle treats an unmarked column of the same table as a filter after the join.
      on.set(target, [...(on.get(target) || []), bare]);
    }
    const inner = items.filter((i) => !on.has(i.alias));
    for (const a of on.keys()) if (!items.some((i) => i.alias === a)) throw new OraError('ORA-00904', `"${a}": invalid identifier`);
    if (!inner.length) throw new OraError('ORA-01416', 'two tables cannot be outer-joined to each other');
    const out = inner.flatMap((it, i) => (i ? [id('CROSS'), id('JOIN'), ...it.nodes] : it.nodes));
    const placed = new Set(inner.map((i) => i.alias));
    const todo = items.filter((i) => on.has(i.alias));
    while (todo.length) {
      const k = todo.findIndex((it) => [...this.aliasesIn(on.get(it.alias).flat(), items)].every((a) => a === it.alias || placed.has(a)));
      if (k < 0) throw new OraError('ORA-01416', 'two tables cannot be outer-joined to each other');
      const [it] = todo.splice(k, 1);
      out.push(id('LEFT'), id('JOIN'), ...it.nodes, id('ON'), ...joinAnd(on.get(it.alias)));
      placed.add(it.alias);
    }
    c.from = out;
    c.where = joinAnd(keep);
  }

  from(nodes) {
    const out = [];
    let inOn = [];
    const flush = () => { if (inOn.length) out.push(...this.expr(inOn)); inOn = []; };
    let on = false;
    nodes.forEach((n, i) => {
      if (isId(n, 'ON')) { on = true; out.push(n); return; }
      if (isOp(n, ',') || isId(n, 'JOIN', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'CROSS', 'NATURAL')) { flush(); on = false; out.push(n); return; }
      if (on) { inOn.push(n); return; }
      if (isId(n, 'AS')) throw new OraError('ORA-00933', 'SQL command not properly ended (Oracle does not allow AS before a table alias)');
      if (isId(n, 'FUSION') && isOp(nodes[i + 1], '.')) return;
      if (isOp(n, '.') && isId(nodes[i - 1], 'FUSION')) return;
      if (isId(n, 'TABLE') && nodes[i + 1]?.t === 'grp') throw unsupported('TABLE()');
      if (n.t === 'grp') out.push({ ...n, kids: isQuery(n) ? this.query(n.kids) : isId(nodes[i - 1], 'USING') ? n.kids : this.from(n.kids) });
      else out.push(...(n.t === 'id' ? this.words([n]) : [n]));
    });
    flush();
    return out;
  }

  /* CONNECT BY. The FROM is numbered once (in sibling order), the walk runs over
     row numbers, and the original aliases are joined back for the outer SELECT. */
  hierarchy(c) {
    const k = ++this.n;
    const H = `h__${k}`, S = `s__${k}`;
    const ansi = some(c.from, (n) => isId(n, 'JOIN'), false);
    const ctes = [];
    const items = [];
    const swapped = [];
    // Replace every table in FROM with a row-numbered copy, keeping aliases and joins.
    const parts = [[]];
    let on = false;
    for (const n of c.from) {
      if (isOp(n, ',') || isId(n, 'JOIN', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'OUTER', 'CROSS', 'NATURAL')) { parts.push({ sep: n }, []); on = false; continue; }
      if (isId(n, 'ON', 'USING')) { on = true; parts.push({ sep: n }, []); parts.at(-1).cond = true; continue; }
      parts.at(-1).push(n);
    }
    for (const p of parts) {
      if (p.sep) { swapped.push(p.sep); continue; }
      if (!p.length) continue;
      if (p.cond) { swapped.push(...p); continue; }
      const it = this.items(p)[0];
      const t = `${S}_t${items.length + 1}`;
      ctes.push(raw(`${t} AS MATERIALIZED (SELECT row_number() OVER () AS rn__, x__.* FROM`), ...this.from(it.src), raw('x__),'));
      const alias = it.alias ?? `IV__${items.length + 1}`;
      items.push({ ...it, alias, cte: t });
      swapped.push(raw(t), { t: 'id', v: alias, sp: true });
    }
    const q = (a) => print([{ t: 'id', v: a }]);

    // Join predicates apply before the walk, single-table filters after it.
    const joins = [], filters = [];
    for (const p of c.where ? conjuncts(c.where) : []) {
      const isJoin = !ansi && (some(p, (n) => isOp(n, '(+)'), false) || this.aliasesIn(p, items).size > 1);
      (isJoin ? joins : filters).push(p);
    }
    const s = { select: [], from: swapped, where: joins.length ? joinAnd(joins) : null };
    this.outerJoins(s);
    const refs = items.map((it, i) => `${q(it.alias)}.rn__ AS r${i + 1}__`).join(', ');
    const sOrder = c.siblings ? print([raw('ORDER BY'), ...this.expr(c.siblings)]) : `ORDER BY ${items.map((it) => `${q(it.alias)}.rn__`).join(', ')}`;
    ctes.push(raw(`${S} AS MATERIALIZED (SELECT row_number() OVER (${sOrder}) AS rn__, ${refs} FROM`), ...this.from(s.from),
      ...(s.where?.length ? [id('WHERE'), ...this.expr(s.where)] : []), raw('),'));

    // Turn a numbered row back into its original aliases. Anything read from another
    // row (PRIOR, CONNECT_BY_ROOT, the path) does this in its own subquery scope, so
    // column names resolve there exactly as the player wrote them.
    const expand = (row) => items.map((it, i) => `LEFT JOIN ${it.cte} ${q(it.alias)} ON ${q(it.alias)}.rn__ = ${row}.r${i + 1}__`).join(' ');

    // Operand after PRIOR / CONNECT_BY_ROOT: a bracket, a function call or a column.
    const operand = (ns, i) => {
      if (!ns[i]) throw new OraError('ORA-00936', 'missing expression after PRIOR');
      let j = i + 1;
      while (isOp(ns[j], '.')) j += 2;
      if (ns[j]?.t === 'grp' && nameOf(ns[j - 1]) && !isQuery(ns[j])) j++;
      return [ns.slice(i, j), j];
    };
    const priors = [];
    const cond = (ns, level) => {
      const out = [];
      for (let i = 0; i < ns.length; i++) {
        const n = ns[i];
        if (isId(n, 'PRIOR')) {
          const [o, j] = operand(ns, i + 1);
          priors.push(print(this.expr(o)));
          out.push(raw(`pr__${k}.p${priors.length}__`)); i = j - 1;
        } else if (isId(n, 'LEVEL') && !isOp(ns[i - 1], '.')) out.push(raw(level));
        else if (n.t === 'grp' && !isQuery(n)) out.push({ ...n, kids: cond(n.kids, level) });
        else out.push(n);
      }
      return out;
    };
    let conn = c.connect;
    const nocycle = isId(conn[0], 'NOCYCLE');
    if (nocycle) conn = conn.slice(1);
    const connSql = print(this.expr(cond(conn, `(${H}.lvl__ + 1)`)));
    const startSql = c.start ? print(this.expr(cond(c.start, '1'))) : 'true';
    const guard = priors.length ? `CASE WHEN ${S}.rn__ = ANY(${H}.path__) THEN ora_loop(${nocycle}) ELSE true END` : 'true';
    ctes.push(raw(`${H} AS (SELECT ${S}.rn__, 1 AS lvl__, ARRAY[${S}.rn__] AS path__ FROM ${S} ${expand(S)} WHERE ${startSql}
      UNION ALL SELECT ${S}.rn__, ${H}.lvl__ + 1, array_append(${H}.path__, ${S}.rn__) FROM ${H}
      ${priors.length ? `CROSS JOIN LATERAL (SELECT ${priors.map((x, i) => `${x} AS p${i + 1}__`).join(', ')} FROM ${S} ${expand(S)} WHERE ${S}.rn__ = ${H}.rn__) pr__${k}` : ''}
      CROSS JOIN ${S} ${expand(S)}
      WHERE CASE WHEN (${connSql}) THEN ${guard} ELSE false END)`));

    const lookup = (o, rn) => {
      const e = print(this.expr(o));
      return raw(`(SELECT ${e} FROM ${S} ${S}_r ${expand(`${S}_r`)} WHERE ${S}_r.rn__ = ${rn})`);
    };
    const pseudo = (ns, after = false) => {
      const out = [];
      for (let i = 0; i < ns.length; i++) {
        const n = ns[i];
        const free = !isOp(ns[i - 1], '.') && !isId(ns[i - 1], 'AS');
        if (isId(n, 'LEVEL') && free) out.push(raw(`${H}.lvl__`));
        else if (isId(n, 'CONNECT_BY_ISLEAF') && free) {
          out.push(raw(`(CASE WHEN EXISTS (SELECT 1 FROM ${H} c__ WHERE c__.path__[1:cardinality(c__.path__)-1] = ${H}.path__) THEN 0 ELSE 1 END)`));
        } else if (isId(n, 'CONNECT_BY_ROOT')) { const [o, j] = operand(ns, i + 1); out.push(lookup(o, `${H}.path__[1]`)); i = j - 1; }
        else if (isId(n, 'PRIOR')) { const [o, j] = operand(ns, i + 1); out.push(lookup(o, `${H}.path__[cardinality(${H}.path__)-1]`)); i = j - 1; }
        else if (isId(n, 'SYS_CONNECT_BY_PATH') && ns[i + 1]?.t === 'grp') {
          if (after) throw new OraError('ORA-30002', 'SYS_CONNECT_BY_PATH function is not allowed here');
          const [e, sep] = commas(ns[++i].kids);
          if (sep?.length !== 1 || sep[0].t !== 'str') throw new OraError('ORA-30003', 'illegal parameter in SYS_CONNECT_BY_PATH function');
          out.push(raw(`(SELECT string_agg(${quote(sep[0].v)} || coalesce((${print(this.expr(e))})::text, ''), '' ORDER BY u__.o) FROM unnest(${H}.path__) WITH ORDINALITY u__(rn, o) JOIN ${S} ${S}_r ON ${S}_r.rn__ = u__.rn ${expand(`${S}_r`)})`));
        } else if (n.t === 'grp' && !isQuery(n)) out.push({ ...n, kids: pseudo(n.kids, after) });
        else out.push(n);
      }
      return out;
    };
    // Name bare pseudocolumns, so an outer query can refer to them.
    c.select = commas(c.select).flatMap((it, i) => {
      const x = isId(it.at(-1), 'LEVEL', 'CONNECT_BY_ISLEAF') && it.length === 1 ? [...it, id('AS'), it[0]] : it;
      return i ? [op(','), ...x] : x;
    });
    const agg = c.group || some(c.select, (n, i, a) => isId(n, 'DISTINCT') || (isId(n, 'COUNT', 'SUM', 'MIN', 'MAX', 'AVG', 'LISTAGG') && a[i + 1]?.t === 'grp' && !isId(a[i + 2], 'OVER')), false);
    const out = [raw('WITH RECURSIVE'), ...ctes, id('SELECT'), ...this.expr(pseudo(c.select)),
      raw(`FROM ${H} JOIN ${S} ON ${S}.rn__ = ${H}.rn__ ${expand(S)}`)];
    if (filters.length) {
      if (some(filters.flat(), (n) => isId(n, 'ROWNUM'), false)) throw unsupported('ROWNUM in a CONNECT BY query');
      out.push(id('WHERE'), ...this.expr(pseudo(joinAnd(filters), true)));
    }
    if (c.group) out.push(id('GROUP'), id('BY'), ...this.expr(pseudo(c.group, true)));
    if (c.having) out.push(id('HAVING'), ...this.expr(pseudo(c.having, true)));
    if (c.order) out.push(id('ORDER'), id('BY'), ...this.expr(pseudo(c.order)));
    else if (!agg) out.push(raw(`ORDER BY ${H}.path__`));
    if (c.fetch) out.push(...c.fetch);
    return [raw('SELECT * FROM'), grp(out), raw(`q__${k}`)];
  }

  /* ---------- expressions ---------- */

  expr(nodes) {
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], nx = nodes[i + 1];
      if (n.t === 'raw') { out.push(n); continue; }
      if (n.t === 'grp') { out.push({ ...n, kids: isQuery(n) ? this.query(n.kids) : this.expr(n.kids) }); continue; }
      if (n.t === 'bind') { out.push(...this.bind(n.v)); continue; }
      if (isOp(n, '::')) throw new OraError('ORA-00933', 'SQL command not properly ended (:: is Postgres: use CAST)');
      if (n.t === 'str' && /^(\d{4}-\d\d-\d\d|\d\d?[-/]\w{2,9}[-/]\d{2,4})( .*)?$/.test(n.v)) {
        const p = nodes[i - 1], pp = nodes[i - 2];
        const compared = p && (['=', '<', '>', '<=', '>=', '<>', '!='].some((o) => isOp(p, o)) || isId(p, 'BETWEEN') || (isId(p, 'AND') && some(nodes.slice(Math.max(0, i - 4), i), (x) => isId(x, 'BETWEEN'), false)));
        const isChar = pp?.t === 'grp' && isId(nodes[i - 3], 'TO_CHAR');
        if (compared && !isChar) throw new OraError('ORA-01861', `literal does not match format string: '${n.v}' is text, not a date. Use DATE 'YYYY-MM-DD' or TO_DATE`);
      }
      if (n.t !== 'id' || isOp(nodes[i - 1], '.') || isOp(nx, '.')) { out.push(n); continue; }
      if (nx?.t === 'grp') {
        const r = this.call(n, nx, nodes, i);
        if (r) { out.push(...r.nodes); i = r.next - 1; continue; }
      }
      if (isId(n, 'DATE', 'TIMESTAMP') && nx?.t === 'str') {
        if (n.v === 'DATE' && !/^\d{4}-\d{1,2}-\d{1,2}$/.test(nx.v)) throw new OraError('ORA-01861', 'literal does not match format string (a DATE literal is YYYY-MM-DD)');
        out.push(raw(`timestamp ${quote(nx.v)}`)); i++; continue;
      }
      if (isId(n, 'SYSDATE')) { out.push(raw('ora_sysdate()')); continue; }
      if (isId(n, 'ROWNUM')) { out.push(raw('row_number() OVER ()')); if (isOp(nx, ',') || !nx) out.push(id('AS'), id('ROWNUM')); continue; }
      out.push(...this.words([n]));
    }
    return out;
  }

  words(ns) {
    for (const n of ns) {
      if (NOT_ORACLE[n.v]) throw new OraError(...NOT_ORACLE[n.v]);
      if (NOT_HERE.has(n.v)) throw unsupported(n.v);
    }
    return ns;
  }

  bind(name) {
    if (!(name in this.binds)) throw new OraError('ORA-01008', `not all variables bound (:${name} is not a parameter of this case)`);
    const { type, value } = this.binds[name];
    if (value === null || value === undefined || value === '') return [raw(type === 'date' ? 'NULL::timestamp' : type === 'number' ? 'NULL::numeric' : 'NULL::text')];
    if (type === 'date') return [raw(`timestamp ${quote(value)}`)];
    if (type === 'number') return [raw(`(${Number(value)})::numeric`)];
    return [raw(`${quote(String(value))}::text`)];
  }

  call(n, g, nodes, i) {
    const next = i + 2;
    const args = () => commas(g.kids).map((a) => this.expr(a));
    const P = (xs) => print(xs);
    const fn = (name) => ({ nodes: [raw(name), grp(this.expr(g.kids))], next });
    switch (n.v) {
      case 'DECODE': {
        const a = args();
        if (a.length < 3) throw new OraError('ORA-00938', 'not enough arguments for function');
        let s = 'CASE';
        let k = 1;
        for (; k + 1 < a.length; k += 2) s += ` WHEN (${P(a[0])}) IS NOT DISTINCT FROM (${P(a[k])}) THEN ${P(a[k + 1])}`;
        if (k < a.length) s += ` ELSE ${P(a[k])}`;
        return { nodes: [raw(`(${s} END)`)], next };
      }
      case 'NVL2': {
        const a = args();
        if (a.length !== 3) throw new OraError('ORA-00909', 'invalid number of arguments');
        return { nodes: [raw(`(CASE WHEN (${P(a[0])}) IS NOT NULL THEN ${P(a[1])} ELSE ${P(a[2])} END)`)], next };
      }
      case 'NVL': {
        const a = args();
        if (a.length !== 2) throw new OraError('ORA-00909', 'invalid number of arguments');
        return { nodes: [raw(`coalesce(${P(a[0])}, ${P(a[1])})`)], next };
      }
      case 'GREATEST': case 'LEAST': {
        const a = args().map(P);
        return { nodes: [raw(`(CASE WHEN ${a.map((x) => `(${x}) IS NULL`).join(' OR ')} THEN NULL ELSE ${n.v.toLowerCase()}(${a.join(', ')}) END)`)], next };
      }
      case 'TRIM': return some(g.kids, (x) => isId(x, 'FROM'), false) ? null : fn('ora_trim');
      case 'USERENV': return { nodes: [raw("'US'::text")], next };
      case 'CAST': {
        const k = g.kids.findLastIndex((x) => isId(x, 'AS'));
        if (k < 0) throw new OraError('ORA-00905', 'missing keyword (CAST needs AS)');
        const ty = g.kids[k + 1], len = g.kids[k + 2];
        const m = { DATE: 'timestamp(0)', TIMESTAMP: 'timestamp', NUMBER: 'numeric', INTEGER: 'numeric', VARCHAR2: 'varchar', CHAR: 'char', NVARCHAR2: 'varchar' }[ty?.v];
        if (!m) throw unsupported(`CAST to ${ty?.v ?? 'that type'}`);
        const size = len?.t === 'grp' ? `(${print(len.kids.filter((x) => !isId(x, 'CHAR', 'BYTE')))})` : '';
        return { nodes: [raw(`CAST(${P(this.expr(g.kids.slice(0, k)))} AS ${m}${size})`)], next };
      }
      case 'LISTAGG': return this.listagg(g, nodes, next);
      case 'EXTRACT': return { nodes: [id('EXTRACT'), grp([g.kids[0], ...this.expr(g.kids.slice(1))])], next };
      case 'MIN': case 'MAX':
        if (isId(nodes[next], 'KEEP')) return this.keep(n, g, nodes, next);
        return null;
      case 'SUM': case 'COUNT': case 'AVG':
        if (isId(nodes[next], 'KEEP')) throw unsupported(`${n.v} with KEEP`, 'MAX or MIN with KEEP works.');
        return null;
      default:
        this.words([n]);
        return null;
    }
  }

  listagg(g, nodes, next) {
    const [first, sepNodes] = commas(g.kids);
    let e = first;
    const distinct = isId(e[0], 'DISTINCT');
    if (distinct) e = e.slice(1);
    if (some(g.kids, (x) => isId(x, 'OVERFLOW'), false)) throw unsupported('LISTAGG ... ON OVERFLOW');
    const sep = sepNodes ? print(this.expr(sepNodes)) : "''";
    let order = '';
    let ob = null;
    if (isId(nodes[next], 'WITHIN') && isId(nodes[next + 1], 'GROUP') && nodes[next + 2]?.t === 'grp') {
      ob = nodes[next + 2].kids.slice(2);
      order = ` ORDER BY ${print(this.expr(ob))}`;
      next += 3;
    }
    const x = `(${print(this.expr(e))})::text`;
    if (distinct && ob) {
      const desc = isId(ob.at(-1), 'DESC');
      const bare = ob.filter((t, k) => !(k === ob.length - 1 && isId(t, 'ASC', 'DESC')));
      if (print(bare) !== print(e)) throw unsupported('LISTAGG(DISTINCT x) ordered by something other than x');
      order = ` ORDER BY ${x}${desc ? ' DESC' : ''}`;
    }
    if (isId(nodes[next], 'OVER')) {
      if (distinct) throw unsupported('LISTAGG(DISTINCT ...) OVER');
      const w = print(this.expr(nodes[next + 1].kids));
      return { nodes: [raw(`string_agg(${x}, ${sep}) OVER (${w}${order} ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)`)], next: next + 2 };
    }
    return { nodes: [raw(`string_agg(${distinct ? 'DISTINCT ' : ''}${x}, ${sep}${order})`)], next };
  }

  keep(n, g, nodes, next) {
    const k = nodes[next + 1]?.kids;
    if (!k || !isId(k[0], 'DENSE_RANK') || !isId(k[1], 'FIRST', 'LAST') || !isId(k[2], 'ORDER')) throw new OraError('ORA-02000', 'missing DENSE_RANK keyword');
    if (isId(nodes[next + 2], 'OVER')) throw unsupported('KEEP ... OVER');
    const last = isId(k[1], 'LAST');
    const order = commas(k.slice(4)).map((o) => {
      if (some(o, (t) => isId(t, 'NULLS'), false)) throw unsupported('NULLS FIRST/LAST inside KEEP');
      const desc = isId(o.at(-1), 'DESC');
      const e = isId(o.at(-1), 'ASC', 'DESC') ? o.slice(0, -1) : o;
      return `${print(this.expr(e))} ${desc !== last ? 'DESC' : 'ASC'}`;
    });
    const x = print(this.expr(g.kids));
    return { nodes: [raw(`(array_agg(${x} ORDER BY ${order.join(', ')}, ${x} ${n.v === 'MAX' ? 'DESC NULLS LAST' : 'ASC NULLS LAST'}))[1]`)], next: next + 2 };
  }
}

/** Translate one Oracle query. Returns { sql, notes }. */
export function translate(oracleSql, options = {}) {
  const notes = [];
  let toks = tokenise(oracleSql);
  while (isOp(toks.at(-1), ';')) {
    toks.pop();
    if (!notes.length) notes.push('A trailing semicolon is fine here, but a BI Publisher data set rejects it with ORA-00911.');
  }
  if (!toks.length) throw new OraError('ORA-00900', 'there is no SQL to run');
  if (toks.some((t) => isOp(t, ';'))) throw new OraError('ORA-00911', 'invalid character ";" (one statement at a time)');
  if (isId(toks[0]) && DML.has(toks[0].v)) throw new OraError(null, 'Read only. A BI Publisher data set can look, but it can’t touch.', 'unsupported');
  const t = new Translator(options);
  return { sql: print(t.query(tree(toks))), notes };
}
