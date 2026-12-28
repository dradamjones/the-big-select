import { translate, OraError } from './translate.js';
import { PRELUDE } from './prelude.js';
import { TABLES } from './schema.js';
import { buildData } from './data.js';

const PG_TYPE = { n: 'numeric', t: 'text', d: 'timestamp(0)' };
export const COLUMNS = Object.fromEntries(Object.entries(TABLES).map(([t, d]) => [t, new Set(d.columns.map((c) => c[0]))]));
const lit = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

export function loadSql(schema, data) {
  let s = `create schema ${schema}; set search_path = ${schema}, pg_catalog;\n`;
  for (const [t, def] of Object.entries(TABLES)) {
    const cols = def.columns;
    s += `create table ${t.toLowerCase()} (${cols.map((c) => `${c[0].toLowerCase()} ${PG_TYPE[c[1]]}`).join(', ')});\n`;
    s += `insert into ${t.toLowerCase()} values ${data[t].map((r) => `(${cols.map((c) => lit(r[c[0]])).join(',')})`).join(',\n')};\n`;
    s += `analyze ${t.toLowerCase()};\n`;
  }
  return s;
}

const upper = (s) => `"${s.toUpperCase()}"`;
export function oracleError(e, sql = '') {
  if (e instanceof OraError) return e;
  const m = e.message || String(e);
  let x;
  if ((x = /^(ORA-\d+): (.*)/s.exec(m))) return new OraError(x[1], x[2]);
  if ((x = /^NOTHERE: (.*)/s.exec(m))) return new OraError(null, `${x[1]} isn't supported in this game, though Oracle may well run it.`, 'unsupported');
  if (/__/.test(m)) return new OraError(null, `The game couldn't run that hierarchy query. Try joining first in an inline view, then CONNECT BY on the result.`, 'unsupported');
  switch (e.code) {
    case '42P01': x = /"([^"]+)"/.exec(m);
      return /missing FROM-clause|invalid reference/.test(m) ? new OraError('ORA-00904', `${upper(x[1])}: invalid identifier`) : new OraError('ORA-00942', `table or view does not exist: ${x[1].toUpperCase()}`);
    case '42703': x = /column "?([\w.$#]+)"?/.exec(m); return new OraError('ORA-00904', `${upper(x?.[1] ?? '?')}: invalid identifier`);
    case '42702': x = /"([^"]+)"/.exec(m); return new OraError('ORA-00918', `column ambiguously defined: ${x[1].toUpperCase()}`);
    case '42803': return /must appear/.test(m) && !/GROUP\s+BY/i.test(sql) ? new OraError('ORA-00937', 'not a single-group group function') : /must appear/.test(m) ? new OraError('ORA-00979', 'not a GROUP BY expression') : new OraError('ORA-00934', 'group function is not allowed here');
    case '21000': return new OraError('ORA-01427', 'single-row subquery returns more than one row');
    case '22012': return new OraError('ORA-01476', 'divisor is equal to zero');
    case '22P02': return new OraError('ORA-01722', 'invalid number');
    case '42P20': return new OraError('ORA-30483', 'window functions are not allowed here');
    case '42P10': return new OraError('ORA-01791', 'not a SELECTed expression');
    case '42804': return new OraError('ORA-00932', `inconsistent datatypes (${m})`);
    case '42601': return /same number of columns/.test(m) ? new OraError('ORA-01789', 'query block has incorrect number of result columns')
      : /subquery must return/.test(m) ? new OraError('ORA-00913', 'too many values')
        : /end of input/.test(m) ? new OraError('ORA-00936', 'missing expression (the query stops short)')
          : new OraError('ORA-00933', `SQL command not properly ended (${m.replace('syntax error at or near', 'the trouble starts near')})`);
    case '42883': {
      x = /function (?:\w+\.)?(\w+)\(/.exec(m);
      return x ? new OraError(null, `${x[1].toUpperCase()} isn't available with those arguments in this game. Check the spelling and arguments; if it's a real Oracle function, the gap is ours.`, 'unsupported')
        : new OraError('ORA-00932', `inconsistent datatypes (${m})`);
    }
    default: return new OraError(null, m, 'unsupported');
  }
}

export class Engine {
  constructor(db) { this.db = db; }

  static async create(PGlite, options) {
    const db = await PGlite.create({
      ...options,
      parsers: { 1114: (s) => s, 1700: Number, 20: Number, 701: Number },
    });
    await db.exec(PRELUDE);
    for (const which of ['main', 'alt']) await db.exec(loadSql(which === 'main' ? 'books' : 'other_books', buildData(which)));
    await db.exec('set join_collapse_limit = 16; set from_collapse_limit = 16; set jit = off;');
    return new Engine(db);
  }

  /** Run Oracle SQL. Returns { columns, types, rows, notes }; throws OraError. */
  async run(sql, { binds = {}, dataset = 'main' } = {}) {
    try {
      const t = translate(sql, { binds, columns: COLUMNS });
      await this.db.exec(`set search_path = ora, ${dataset === 'main' ? 'books' : 'other_books'}, pg_catalog`);
      const r = await this.db.query(t.sql, [], { rowMode: 'array' });
      const keep = r.fields.map((f, i) => i).filter((i) => !/__$/.test(r.fields[i].name));
      return {
        columns: keep.map((i) => { const n = r.fields[i].name; return n === '?column?' || n === 'case' ? 'EXPR' : n === n.toLowerCase() ? n.toUpperCase() : n; }),
        types: keep.map((i) => (r.fields[i].dataTypeID === 1114 ? 'd' : [20, 21, 23, 700, 701, 1700].includes(r.fields[i].dataTypeID) ? 'n' : 't')),
        rows: r.rows.map((row) => keep.map((i) => (row[i] === '' ? null : row[i]))),
        notes: t.notes,
      };
    } catch (e) { throw oracleError(e, sql); }
  }
}
