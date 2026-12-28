// Builds the books of Harlan Quay Freight. Everything and everyone is invented.
// 'main' is what the player sees; 'alt' has the same shape but different people,
// so an answer that only fits the visible books gets caught.

export const EOT = '4712-12-31';
export const RUN_DATE = '2026-11-01';
export const PAY_DATE = '2026-10-30';
const PAYDAYS = ['2026-07-31', '2026-08-28', '2026-09-30', '2026-10-30'];

const FIRST = 'Ada,Amos,Anwar,Beatriz,Bram,Callum,Chidi,Clara,Corin,Dalia,Darius,Dorothea,Edda,Elias,Emeka,Enid,Esther,Farah,Felix,Gareth,Giulia,Gwen,Hana,Harvey,Idris,Imelda,Isaac,Ivy,Jamila,Jonah,Kasia,Keir,Leila,Leopold,Lucia,Magnus,Maud,Mei,Milo,Nadia,Nell,Niall,Olga,Omar,Orla,Oscar,Petra,Quentin,Rana,Reuben,Rosa,Rowan,Samir,Selma,Silas,Sunita,Tariq,Tess,Tobias,Uma,Viktor,Walter,Wren,Xavier,Yusuf,Zelda'.split(',');
const LAST = 'Abbot,Adeyemi,Akhtar,Alder,Baptiste,Barrow,Bianchi,Blythe,Bose,Carrow,Castellan,Chowdhury,Corrigan,Dace,Delacroix,Dray,Eastman,Egan,Eze,Fairley,Fenwright,Finch,Gallo,Garrick,Greaves,Haddad,Hale,Holloway,Ibarra,Inkster,Jessop,Joshi,Kaplan,Kovacs,Lachlan,Larkspur,Lindqvist,Mackie,Mbeki,Mercer,Moreau,Nakamura,Novak,Oakes,Oduya,Osei,Pell,Pereira,Quill,Rahman,Redfern,Rourke,Salter,Sato,Sorensen,Stroud,Tamm,Teller,Thorne,Underhill,Varga,Vane,Weir,Whitlock,Yates,Zielinski'.split(',');

const JOBS = [[1, 'CEO', 'Chief Executive'], [2, 'DIVH', 'Division Head'], [3, 'DMGR', 'Department Manager'], [4, 'DOCK', 'Dock Hand'], [5, 'COLD', 'Cold Store Operative'],
  [6, 'DRIV', 'Driver'], [7, 'CLRK', 'Accounts Clerk'], [8, 'PAYA', 'Payroll Analyst'], [9, 'SYSA', 'Systems Analyst'], [10, 'SALE', 'Sales Agent'], [11, 'CLMH', 'Claims Handler']];

// id, name, parent, parent in the draft tree, staff job, extra staff
const ORGS = [
  [100, 'Harlan Quay Freight', null, null, null, 0],
  [110, 'Operations', 100, 100, null, 0],
  [111, 'Docks', 110, 110, null, 0],
  [112, 'Dock East', 111, 111, 4, 7],
  [113, 'Dock West', 111, 111, 4, 6],
  [114, 'Cold Storage', 110, 140, null, 0],
  [115, 'Cold Store Day', 114, 114, 5, 6],
  [116, 'Cold Store Night', 114, 114, 5, 5],
  [117, 'Haulage', 110, 110, 6, 8],
  [120, 'Finance', 100, 100, null, 0],
  [121, 'Accounts Payable', 120, 120, 7, 4],
  [122, 'Treasury', 120, 120, 7, 3],
  [130, 'People and Payroll', 100, 100, null, 0],
  [131, 'HR Systems', 130, 120, 9, 3],
  [132, 'Payroll Office', 130, 120, 8, 4],
  [140, 'Commercial', 100, 100, null, 0],
  [141, 'Sales', 140, 140, 10, 6],
  [142, 'Customer Claims', 140, 110, 11, 4],
];

const day = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function buildData(which) {
  const main = which === 'main';
  let seed = main ? 19410207 : 77003;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (xs) => xs[int(0, xs.length - 1)];
  const shuffled = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const date = (from, spanDays) => day(from, int(0, spanDays));

  const T = { PER_ALL_PEOPLE_F: [], PER_PERSON_NAMES_F: [], PER_PERIODS_OF_SERVICE: [], PER_ALL_ASSIGNMENTS_M: [], PER_ASSIGNMENT_SUPERVISORS_F: [],
    HR_ALL_ORGANIZATION_UNITS_F_VL: [], PER_JOBS_F_VL: [], PER_ORG_TREE_NODE: [], FND_TREE_VERSION_VL: [], XX_PAYROLL_REGISTER: [] };
  const base = main ? 300000 : 700000;
  let nextId = base;
  const newId = () => (nextId += int(1, 7));
  const firsts = shuffled(FIRST), lasts = shuffled(LAST);
  let nm = 0, personNo = main ? 1040 : 5210;
  const people = [];

  /* A person with one straightforward employment, before any trouble is added. */
  function hire(orgId, jobId, { name, start, type = 'E', end = null } = {}) {
    const [first, last] = main && name ? name : [firsts[nm % firsts.length], lasts[(nm * 5 + Math.floor(nm / lasts.length)) % lasts.length]];
    nm++;
    personNo += int(1, 4);
    const p = { id: newId(), no: String(personNo), first, last, start: start || date('2012-01-09', 4700), org: orgId, job: jobId, type, end, periods: [], asg: null, bank: `BR-${int(10000, 99999)}`, pay: int(1650, 3300) + int(0, 99) / 100 };
    const pos = { id: newId(), start: p.start, end };
    p.periods.push(pos);
    p.asg = newId();
    p.rows = [];
    addRow(p, { start: p.start, end: end || EOT, org: orgId, pos: pos.id });
    if (end) addRow(p, { start: day(end, 1), end: EOT, org: orgId, pos: pos.id, status: 'INACTIVE' });
    people.push(p);
    return p;
  }
  function addRow(p, r) {
    const row = { ASSIGNMENT_ID: r.asg || p.asg, PERSON_ID: p.id, PERIOD_OF_SERVICE_ID: r.pos ?? p.periods.at(-1).id, EFFECTIVE_START_DATE: r.start, EFFECTIVE_END_DATE: r.end || EOT,
      EFFECTIVE_SEQUENCE: r.seq || 1, EFFECTIVE_LATEST_CHANGE: r.latest || 'Y', ASSIGNMENT_NUMBER: r.number || `${p.type}${p.no}`, ASSIGNMENT_TYPE: r.type || p.type,
      ASSIGNMENT_STATUS_TYPE: r.status || 'ACTIVE', SYSTEM_PERSON_TYPE: p.type === 'C' ? 'CWK' : 'EMP', PRIMARY_FLAG: r.primary || 'Y', ORGANIZATION_ID: r.org, JOB_ID: r.job || p.job,
      CREATED_BY: r.by || (r.start < '2025-01-01' ? 'HCM_LOADER' : pick(['HRSYS1', 'HRSYS2'])), CREATION_DATE: r.keyed || day(r.start, -int(2, 12)) };
    p.rows.push(row);
    return row;
  }
  const live = (p) => p.rows.at(-1);
  function change(p, on, patch) {
    live(p).EFFECTIVE_END_DATE = day(on, -1);
    return addRow(p, { start: on, org: patch.org ?? live(p).ORGANIZATION_ID, ...patch });
  }

  /* --- The honest staff --- */
  const boss = {};
  const ceo = hire(100, 1, { name: ['Thaddeus', 'Crane'], start: '2011-04-04' });
  const cast = { 110: ['Marguerite', 'Dunmore'], 120: ['Osric', 'Bellamy'], 130: ['Ines', 'Calloway'], 140: ['Leonard', 'Achebe'], 111: ['Hollis', 'Grady'], 114: ['Wilhelmina', 'Stokes'],
    116: ['Rufus', 'Kemble'], 121: ['Mabel', 'Strand'], 142: ['Conrad', 'Voss'], 132: ['Judith', 'Okonkwo'], 131: ['Desmond', 'Pike'] };
  boss[100] = ceo;
  for (const [id, , parent] of ORGS.slice(1)) {
    const p = hire(id, parent === 100 ? 2 : 3, { name: cast[id], start: date('2012-03-01', 3000) });
    p.mgr = boss[parent];
    boss[id] = p;
  }
  const staff = {};
  for (const [id, , , , job, n] of ORGS) {
    staff[id] = [];
    for (let i = 0; i < n + (main ? 0 : int(0, 2)); i++) {
      const p = hire(id, job, { start: date('2014-01-06', 4100) });
      p.mgr = boss[id];
      staff[id].push(p);
    }
  }
  const pool = shuffled(ORGS.filter((o) => o[4]).flatMap((o) => staff[o[0]].slice(1)).filter((p) => ![116, 132].includes(p.org)));
  const take = (n) => pool.splice(0, n);

  // Old moves between departments, long settled.
  for (const p of take(6)) {
    const from = pick([112, 113, 117, 141].filter((o) => o !== p.org));
    p.rows[0].ORGANIZATION_ID = from;
    change(p, day('2025-02-03', int(0, 300)), { org: p.org });
  }
  // Second jobs.
  for (const p of take(3)) addRow(p, { asg: newId(), start: day('2026-01-05', int(0, 90)), org: pick([112, 115, 141]), number: `E${p.no}-2`, primary: 'N' });
  // Two changes keyed on one day, the day the report runs.
  for (const p of take(main ? 4 : 5)) {
    const wrong = pick([113, 117, 122].filter((o) => o !== p.org));
    change(p, RUN_DATE, { org: wrong, latest: 'N', end: RUN_DATE, keyed: '2026-10-27' });
    addRow(p, { start: RUN_DATE, org: p.org, seq: 2, keyed: '2026-10-28' });
  }
  // Suspended.
  for (const p of take(2)) change(p, day('2026-09-07', int(0, 20)), { status: 'SUSPENDED' });
  // Left recently; the October pay run is their honest last payslip.
  const recent = [112, 141, 117].map((o) => { const p = hire(o, ORGS.find((x) => x[0] === o)[4], { start: date('2019-01-07', 900), end: date('2026-10-05', 20) }); p.mgr = boss[o]; return p; });
  // Left long ago, and stayed left.
  for (let i = 0; i < 7; i++) { const o = pick([112, 113, 115, 117, 121, 141]); hire(o, ORGS.find((x) => x[0] === o)[4], { start: date('2013-01-07', 2000), end: date('2021-01-04', 1700) }).mgr = boss[o]; }
  // Left and came back.
  const back = [113, 117].map((o) => {
    const p = hire(o, ORGS.find((x) => x[0] === o)[4], { start: date('2018-01-08', 900), end: date('2026-01-12', 60) });
    const again = date('2026-06-01', 25);
    live(p).EFFECTIVE_END_DATE = day(again, -1);
    p.periods.push({ id: newId(), start: again, end: null });
    p.asg = newId();
    addRow(p, { start: again, org: o, number: `E${p.no}-2` });
    p.end = null; p.mgr = boss[o]; p.back = again;
    return p;
  });
  // Agency workers, and people who haven't started yet.
  for (const o of [112, 115, 115, 117, 131, 116]) hire(o, ORGS.find((x) => x[0] === o)[4], { type: 'C', start: date('2026-02-02', 200) }).mgr = boss[o];
  for (const o of [113, 141]) hire(o, ORGS.find((x) => x[0] === o)[4], { start: date('2026-11-23', 14) }).mgr = boss[o];

  /* --- The Ghost on the Payroll: the ghosts and the one who feeds on them --- */
  const thief = hire(132, 8, { name: ['Lyle', 'Ferrant'], start: '2017-05-15' });
  thief.mgr = boss[132];
  const ghosts = [112, 115, 117].map((o) => { const p = hire(o, ORGS.find((x) => x[0] === o)[4], { start: date('2016-01-04', 1200), end: date('2026-02-09', 100) }); p.mgr = boss[o]; return p; });
  // An honest shared account, to muddy the water.
  const [a, b] = take(2);
  b.bank = a.bank;

  /* --- Chain of Command: two managers who answer only to each other --- */
  boss[121].loop = boss[142];
  boss[142].loop = boss[121];

  /* --- The Report That Lied: the padded night shift --- */
  const padded = take(main ? 5 : 6);
  for (const p of padded) change(p, day('2026-10-12', int(0, 10)), { org: 116, by: 'RKEMBLE', keyed: `2026-11-0${int(3, 6)}` });
  // Keyed late too, but effective after the report date.
  for (const p of take(2)) change(p, '2026-11-09', { org: 122, by: 'HRSYS1', keyed: '2026-11-10' });

  // Employment terms rows for some of the long-servers.
  for (const p of shuffled(people.filter((x) => x.type === 'E' && !x.end && x.rows.length === 1 && x.start < '2019-01-01')).slice(0, main ? 9 : 11)) {
    p.rows.push({ ...p.rows[0], ASSIGNMENT_ID: newId(), ASSIGNMENT_NUMBER: `ET${p.no}`, ASSIGNMENT_TYPE: 'ET' });
  }

  /* --- Write it all down --- */
  const renamed = new Set(shuffled(people.filter((p) => !p.end && p.start < '2020-01-01' && ![ceo, thief, ...Object.values(boss)].includes(p))).slice(0, 5));
  const local = new Set(shuffled(people).slice(0, 9));
  people.forEach((p, i) => {
    const row = { PERSON_ID: p.id, PERSON_NUMBER: p.no, START_DATE: p.start };
    if (i % 11 === 5 && p.start < '2024-01-01') {
      T.PER_ALL_PEOPLE_F.push({ ...row, EFFECTIVE_START_DATE: p.start, EFFECTIVE_END_DATE: '2024-06-30' }, { ...row, EFFECTIVE_START_DATE: '2024-07-01', EFFECTIVE_END_DATE: EOT });
    } else T.PER_ALL_PEOPLE_F.push({ ...row, EFFECTIVE_START_DATE: p.start, EFFECTIVE_END_DATE: EOT });
    const name = (last, s, e, type = 'GLOBAL', first = p.first) => T.PER_PERSON_NAMES_F.push({ PERSON_ID: p.id, EFFECTIVE_START_DATE: s, EFFECTIVE_END_DATE: e, NAME_TYPE: type, FIRST_NAME: first, LAST_NAME: last, DISPLAY_NAME: `${first} ${last}` });
    if (renamed.has(p)) { const on = date('2023-01-09', 800); name(pick(LAST.filter((l) => l !== p.last)), p.start, day(on, -1)); name(p.last, on, EOT); }
    else name(p.last, p.start, EOT);
    if (local.has(p)) name(p.last, p.start, EOT, 'GB', `${p.first[0]}.`);
    for (const pos of p.periods) T.PER_PERIODS_OF_SERVICE.push({ PERIOD_OF_SERVICE_ID: pos.id, PERSON_ID: p.id, PERIOD_TYPE: p.type, DATE_START: pos.start, ACTUAL_TERMINATION_DATE: pos.end });
    T.PER_ALL_ASSIGNMENTS_M.push(...p.rows);

    const sup = (s, e, m, type = 'LINE_MANAGER') => T.PER_ASSIGNMENT_SUPERVISORS_F.push({ ASSIGNMENT_SUPERVISOR_ID: newId(), EFFECTIVE_START_DATE: s, EFFECTIVE_END_DATE: e, ASSIGNMENT_ID: p.asg, PERSON_ID: p.id, MANAGER_ID: m.id, MANAGER_TYPE: type });
    if (p.mgr) {
      const from = p.back || p.start, to = p.end || EOT;
      if (p.loop) { sup(from, '2026-05-31', p.mgr); sup('2026-06-01', EOT, p.loop); }
      else if (!p.end && i % 7 === 3 && from < '2023-01-01') { sup(from, '2024-03-31', ceo); sup('2024-04-01', to, p.mgr); }
      else sup(from, to, p.mgr);
      if (!p.end && i % 9 === 4 && from < '2026-01-01') sup('2026-02-01', EOT, boss[131], 'PROJECT_MANAGER');
    }
  });
  for (const g of ghosts) g.bank = thief.bank;
  for (const d of PAYDAYS) {
    const from = `${d.slice(0, 7)}-01`;
    for (const p of people) {
      if (p.type !== 'E') continue;
      const employed = p.periods.some((q) => q.start <= d && (!q.end || q.end >= from));
      if (employed || ghosts.includes(p)) T.XX_PAYROLL_REGISTER.push({ PAY_DATE: d, PERSON_NUMBER: p.no, NET_PAY: p.pay, BANK_REF: p.bank });
    }
  }
  for (const [id, name] of ORGS) {
    const old = { 116: 'Night Chill Store', 142: 'Loss Adjusting' }[id];
    if (old) T.HR_ALL_ORGANIZATION_UNITS_F_VL.push({ ORGANIZATION_ID: id, EFFECTIVE_START_DATE: '2011-01-01', EFFECTIVE_END_DATE: '2023-03-31', NAME: old });
    T.HR_ALL_ORGANIZATION_UNITS_F_VL.push({ ORGANIZATION_ID: id, EFFECTIVE_START_DATE: old ? '2023-04-01' : '2011-01-01', EFFECTIVE_END_DATE: EOT, NAME: name });
  }
  for (const [id, code, name] of JOBS) {
    if (id === 5) T.PER_JOBS_F_VL.push({ JOB_ID: id, EFFECTIVE_START_DATE: '2011-01-01', EFFECTIVE_END_DATE: '2021-12-31', JOB_CODE: code, NAME: 'Ice House Porter' });
    T.PER_JOBS_F_VL.push({ JOB_ID: id, EFFECTIVE_START_DATE: id === 5 ? '2022-01-01' : '2011-01-01', EFFECTIVE_END_DATE: EOT, JOB_CODE: code, NAME: name });
  }
  const live_v = main ? 'TV-0007' : 'TV-0031', draft_v = main ? 'TV-0008' : 'TV-0030';
  T.FND_TREE_VERSION_VL.push({ TREE_CODE: 'HQF_ORG_TREE', TREE_VERSION_ID: draft_v, TREE_VERSION_NAME: 'Reorganisation, not approved', STATUS: 'DRAFT' },
    { TREE_CODE: 'HQF_ORG_TREE', TREE_VERSION_ID: live_v, TREE_VERSION_NAME: 'Organisation tree 2025', STATUS: 'ACTIVE' });
  for (const [id, , parent, draft] of shuffled(ORGS)) {
    const s = (x) => (x === null ? null : String(x));
    T.PER_ORG_TREE_NODE.push({ TREE_CODE: 'HQF_ORG_TREE', TREE_VERSION_ID: live_v, PK1_START_VALUE: s(id), PARENT_PK1_VALUE: s(parent) },
      { TREE_CODE: 'HQF_ORG_TREE', TREE_VERSION_ID: draft_v, PK1_START_VALUE: s(id), PARENT_PK1_VALUE: s(draft) });
  }
  return T;
}

/* The person whose chain of command the player climbs. */
export function witness(which) {
  const d = buildData(which);
  const row = d.PER_ALL_ASSIGNMENTS_M.find((r) => r.ORGANIZATION_ID === 115 && r.JOB_ID === 5 && r.ASSIGNMENT_TYPE === 'E' && r.ASSIGNMENT_STATUS_TYPE === 'ACTIVE' && r.EFFECTIVE_END_DATE === EOT && r.PRIMARY_FLAG === 'Y' && r.CREATED_BY === 'HCM_LOADER');
  return d.PER_ALL_PEOPLE_F.find((p) => p.PERSON_ID === row.PERSON_ID).PERSON_NUMBER;
}
