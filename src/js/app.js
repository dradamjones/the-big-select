import { CASES } from './cases.js';
import { TABLES } from './schema.js';
import { store } from './store.js';
import { GUIDE } from './guide.js';
import { palette, press, erase, aliases, defaultAlias, CLAUSES, COMPARE, FUNCTIONS, WORDS, SYMBOLS } from './palette.js';

const app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
const paras = (xs) => xs.map((p) => `<p>${rich(p)}</p>`).join('');
const $ = (sel, root = document) => root.querySelector(sel);

/* ---------- database worker ---------- */

const TIMEOUT = 15000;
let worker, dbState, pending = new Map(), nextId = 0;
function startWorker() {
  dbState = 'loading';
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.ready || data.failed) { dbState = data.ready ? 'ready' : 'failed'; showDbState(); return; }
    const p = pending.get(data.id);
    pending.delete(data.id);
    clearTimeout(p?.timer);
    if (data.error) p?.reject(data.error); else p?.resolve(data.result);
  };
  worker.onerror = () => { dbState = 'failed'; showDbState(); };
}
function ask(message) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      worker.terminate(); pending = new Map(); startWorker(); showDbState();
      reject({ message: 'I gave that query fifteen seconds and it never came back, so I stopped it. Look for a join with a missing condition. The records room is reopening.', kind: 'unsupported' });
    }, TIMEOUT);
    pending.set(id, { resolve, reject, timer });
    worker.postMessage({ id, ...message });
  });
}
function showDbState() {
  const s = $('#db-state');
  if (s) {
    s.textContent = { loading: 'Unlocking the records room…', failed: 'The records room won’t open. Reload the page to try again.', ready: '' }[dbState];
    s.hidden = dbState === 'ready';
  }
  document.querySelectorAll('[data-needs-db]').forEach((b) => { b.disabled = dbState !== 'ready'; });
  if (dbState === 'ready') document.dispatchEvent(new Event('db-ready'));
}

/* ---------- shared bits ---------- */

// Questions that have moved keep the key they were first saved under
const key = (c, i) => c.questions[i].key ?? `${c.id}.${i + 1}`;
const solved = (c) => c.questions.filter((_, i) => store.get('solved', key(c, i))).length;
const closed = (c) => solved(c) === c.questions.length;
const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const showDate = (s) => { const [d, t] = s.split(' '); const [y, m, dd] = d.split('-'); return `${dd}-${MONTHS[m - 1]}-${y}${t && t !== '00:00:00' ? ` ${t}` : ''}`; };

const MAX_ROWS = 200;
function table(r) {
  const cell = (v, i) => (v === null ? '<td class="null">null</td>' : `<td class="${r.types[i]}">${esc(r.types[i] === 'd' ? showDate(v) : v)}</td>`);
  return `<p class="count">${r.rows.length} row${r.rows.length === 1 ? '' : 's'}${r.rows.length > MAX_ROWS ? `, showing the first ${MAX_ROWS}` : ''}</p>
  <div class="scroll" tabindex="0" role="region" aria-label="Query results"><table><thead><tr>${r.columns.map((c, i) => `<th class="${r.types[i]}" scope="col">${esc(c)}</th>`).join('')}</tr></thead>
  <tbody>${r.rows.slice(0, MAX_ROWS).map((row) => `<tr>${row.map(cell).join('')}</tr>`).join('')}</tbody></table></div>`;
}

const KEYWORDS = new Set('SELECT FROM WHERE AND OR NOT IN EXISTS BETWEEN LIKE IS NULL GROUP BY HAVING ORDER ASC DESC WITH AS UNION ALL MINUS INTERSECT JOIN LEFT RIGHT FULL OUTER INNER CROSS ON USING CASE WHEN THEN ELSE END DISTINCT START CONNECT PRIOR NOCYCLE SIBLINGS LEVEL ROWNUM OVER PARTITION WITHIN KEEP FETCH FIRST ROWS ONLY DATE SYSDATE CONNECT_BY_ROOT CONNECT_BY_ISLEAF'.split(' '));
function highlight(sql) {
  return sql.replace(/(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?)|(:[a-zA-Z]\w*)|([a-zA-Z_][\w$#]*)|([\s\S])/g, (m, com, str, bind, word) =>
    com ? `<i>${esc(m)}</i>` : str ? `<b class="s">${esc(m)}</b>` : bind ? `<b class="p">${esc(m)}</b>` : word && KEYWORDS.has(word.toUpperCase()) ? `<b>${m}</b>` : esc(m));
}

/* ---------- scenes ---------- */

const RAINY = new Set(['street', 'docks']);
const still = matchMedia('(prefers-reduced-motion: reduce)');
let rainTimer;
const rainOn = () => !still.matches && localStorageGet('rain') !== 'off';
function localStorageGet(k) { try { return localStorage.getItem(`the-big-select-${k}`); } catch { return null; } }

const scene = (name, inner = '') => `<div class="scene" data-scene="${name}" style="background-image:url(art/${name}.png)">${RAINY.has(name) ? '<canvas aria-hidden="true"></canvas>' : ''}${inner}</div>`;

// Rain falls on the same pixel grid as the art: 384 pixels across, a dozen frames a second.
function rain() {
  clearInterval(rainTimer);
  const canvas = $('.scene canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const box = canvas.parentElement;
  const size = () => { const scale = Math.ceil(box.clientWidth / 384); canvas.width = Math.ceil(box.clientWidth / scale); canvas.height = Math.ceil(box.clientHeight / scale); canvas.style.width = `${canvas.width * scale}px`; };
  size();
  if (!rainOn()) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
  const drops = Array.from({ length: 90 }, (_, i) => ({ x: Math.random() * 420, y: Math.random() * 260, near: i % 3 === 0 }));
  rainTimer = setInterval(() => {
    if (document.hidden) return;
    if (Math.abs(canvas.clientWidth - box.clientWidth) > 8) size();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const d of drops) {
      d.y += d.near ? 15 : 10; d.x -= d.near ? 3 : 2;
      if (d.y > canvas.height) { d.y = -10; d.x = Math.random() * (canvas.width + 40); }
      ctx.fillStyle = d.near ? '#86a6b2' : '#385475';
      for (let i = 0; i < (d.near ? 3 : 2); i++) ctx.fillRect(Math.round(d.x - i), Math.round(d.y + i * 3), 1, 3);
    }
  }, 83);
}

const says = (who, name, text) => `<div class="says"><img src="art/${who}.png" width="64" height="64" alt=""><div>${name ? `<p class="who">${esc(name)}</p>` : ''}${paras(text)}</div></div>`;
const next = (c) => { const i = c.questions.findIndex((_, n) => !store.get('solved', key(c, n))); return i < 0 ? 0 : i; };

/* ---------- front page ---------- */

function home() {
  document.title = 'The Big Select';
  app.innerHTML = `
  <header class="cover">${scene('street', '<h1><span>The Big</span> <span>Select</span></h1>')}</header>
  <main class="home">
    <p class="tag">Port Verity. Rain. Somebody is lying to the database. Ask it the right questions in Oracle SQL and find out who.</p>
    <h2>Pick a case</h2>
    <ol class="cases">${CASES.map((c) => `
      <li><a class="box" href="#/${c.id}">
        <img src="art/${c.scene}.png" width="384" height="216" alt="">
        <span class="name">${esc(c.title)}</span>
        <span>${esc(c.teaches)}</span>
        <span class="progress">${c.depth}. ${closed(c) ? 'Case closed' : solved(c) ? `${solved(c)} of ${c.questions.length} answered` : `${c.questions.length} questions`}</span>
      </a></li>`).join('')}</ol>
    <footer>
      <p>The tables are Oracle Fusion HCM’s. The people, the firm and the crimes are invented. Your progress stays in this browser.</p>
      <p><button id="save">Save progress</button> <label class="button">Load progress<input id="load" type="file" accept=".json,application/json"></label> ${still.matches ? '' : `<button id="rain" aria-pressed="${rainOn()}">Rain: ${rainOn() ? 'on' : 'off'}</button>`}</p>
      <p id="file-msg" role="status"></p>
    </footer>
  </main>`;
  $('#save').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([store.export()], { type: 'application/json' }));
    a.download = 'the-big-select-progress.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#load').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { store.import(await f.text()); home(); $('#file-msg').textContent = 'Progress loaded.'; } catch (err) { $('#file-msg').textContent = err.message; }
  };
  if ($('#rain')) $('#rain').onclick = (e) => {
    try { localStorage.setItem('the-big-select-rain', rainOn() ? 'off' : 'on'); } catch { /* storage is off, so it stays as it is */ }
    e.target.textContent = `Rain: ${rainOn() ? 'on' : 'off'}`; e.target.setAttribute('aria-pressed', rainOn()); rain();
  };
  rain();
}

/* ---------- the opening of a case ---------- */

function intro(c) {
  document.title = `${c.title}: The Big Select`;
  app.innerHTML = `
  <main class="intro">
    ${scene(c.scene)}
    <div class="box talk">
      <h1>${esc(c.title)}</h1>
      ${says(c.client, c.clientName, c.brief)}
      <p class="go"><a class="button main" href="#/${c.id}/${next(c) + 1}">${solved(c) ? 'Back to work' : 'Take the case'}</a> <a class="button" href="#/">Not tonight</a></p>
    </div>
  </main>`;
  rain();
}

/* ---------- a question ---------- */

function casePage(c, qi) {
  clearInterval(rainTimer);
  const q = c.questions[qi];
  const k = key(c, qi);
  const last = qi === c.questions.length - 1;
  document.title = `${q.title}: ${c.title}`;
  const params = { main: {}, alt: {} };
  for (const p of c.params) for (const d of ['main', 'alt']) params[d][p.name] = { type: p.type, value: p.values[d] };
  const pal = palette(c, qi);
  const used = c.params.filter((p) => pal.binds.includes(`:${p.name}`));
  const guide = [...pal.seen].filter((t) => GUIDE[t]);
  const TERM = { ':': ':PARAMETER', 'two tables': 'Joining two tables', 'query in FROM': 'A query inside FROM', 'query as a value': 'A query as a value', 'table twice': 'One table, two aliases' };
  const entry = (t) => `<dt>${TERM[t] ?? esc(t)}</dt><dd>${rich(GUIDE[t][0])}${GUIDE[t][1] ? `<pre class="sql" tabindex="0"><code>${highlight(GUIDE[t][1])}</code></pre>` : ''}</dd>`;
  const fresh = guide.filter((t) => pal.fresh.includes(t));

  const btn = (t, label = t) => `<button data-piece="${esc(t)}" class="${pal.fresh.includes(t) ? 'fresh' : ''}">${esc(label)}</button>`;
  const some = (list) => list.filter((t) => pal.seen.has(t)).map((t) => btn(t)).join('');
  const rest = (list) => { const more = list.filter((t) => !pal.seen.has(t)); return more.length ? `<details><summary>More</summary><div class="keys">${more.map((t) => btn(t)).join('')}</div></details>` : ''; };
  const row = (title, html) => (html ? `<h3>${title}</h3><div class="keys">${html}</div>` : '');
  const card = (t, open) => `<details class="card" data-table="${t}" ${open ? 'open' : ''}><summary>${t}</summary><div class="as"></div>
    <div class="keys"><button data-star="${t}" aria-label="All columns of ${t}">*</button><button data-from="${t}" class="table">${t.toLowerCase()}</button></div>
    <div class="keys">${TABLES[t].columns.map(([n]) => `<button data-col="${n}">${n.toLowerCase()}</button>`).join('')}</div>
    <details class="about"><summary>What’s in it?</summary><p>${esc(TABLES[t].note)}</p><ul>${TABLES[t].columns.filter((x) => x[2]).map(([n, , note]) => `<li><code>${n}</code> ${esc(note)}</li>`).join('')}</ul></details></details>`;

  app.innerHTML = `
  <header class="bar">
    <p><a href="#/">Cases</a> <a href="#/${c.id}">${esc(c.title)}</a></p>
    <nav aria-label="Questions" class="${c.questions.length > 11 ? 'many' : ''}">${c.questions.map((x, i) => { const d = store.get('solved', key(c, i)); return `<a href="#/${c.id}/${i + 1}" class="${d ? 'done' : ''}" ${i === qi ? 'aria-current="page"' : ''} aria-label="Question ${i + 1}: ${esc(x.title)}${d ? ', answered' : ''}">${i + 1}</a>`; }).join('')}</nav>
  </header>
  <main class="desk" data-view="brief">
    <div class="views" role="group" aria-label="Show"><button data-view="brief">Brief</button><button data-view="sql">SQL</button><button data-view="results">Results</button></div>
    <section class="story">
      <div class="box">
        <h1>${esc(q.title)}</h1>
        ${says('investigator', '', q.text)}
        <p class="wanted"><strong>Show:</strong> ${q.columns.map(esc).join(', ')}.</p>
        ${fresh.length ? `<div class="new"><h2>New here</h2><dl>${fresh.map(entry).join('')}</dl></div>` : ''}
        <details class="hints" ${store.get('hints', k) ? 'open' : ''}><summary>Stuck?</summary><ol id="hints"></ol><button id="hint"></button></details>
        ${guide.length > fresh.length ? `<details class="guide"><summary>SQL so far</summary><dl>${guide.filter((t) => !fresh.includes(t)).map(entry).join('')}</dl></details>` : ''}
        <p class="go phone"><button class="main" data-view="sql">Write the query</button></p>
      </div>
      ${(c.evidence || []).map((e, i) => `<details class="evidence"><summary>${esc(e.title)}</summary><p>${esc(e.note)}</p><pre class="sql" tabindex="0"><code>${highlight(e.code)}</code></pre>${e.sql ? `<div id="ev-${i}"><p>Fetching…</p></div>` : ''}</details>`).join('')}
    </section>
    <section class="work" aria-label="Your query">
      <p class="facts"><span class="phone"><strong>Show:</strong> ${q.columns.map(esc).join(', ')}</span>${pal.seen.has('SYSDATE') ? '<span><code>SYSDATE</code> is 13-NOV-2026</span>' : ''}${used.map((p) => `<span><code>:${p.name}</code> is ${esc(p.type === 'date' ? showDate(p.values.main) : p.values.main)}</span>`).join('')}</p>
      <div class="editor"><pre aria-hidden="true"><code></code></pre><textarea id="sql" aria-label="Your SQL" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" placeholder="Press the buttons, or type"></textarea></div>
      <p class="actions"><button id="run" class="main" title="Ctrl + Enter" data-needs-db>Run</button><button id="erase">Delete</button><button id="clear">Clear</button><button id="keyboard" aria-pressed="false">Keyboard</button><span id="db-state" role="status"></span></p>
      <div id="message" role="status"></div>
      <div id="outcome"></div>
      <div id="results"><p class="empty">Nothing yet. Run a query and the rows turn up here.</p></div>
    </section>
    <section class="palette" aria-label="Query buttons">
      <div class="keys clauses">${some(CLAUSES)}${some([',', '(', ')'])}</div>
      <div class="tabs" role="group" aria-label="Buttons to show"><button data-tab="tables" aria-pressed="true">Tables</button><button data-tab="filters" aria-pressed="false">Filters</button><button data-tab="more" aria-pressed="false">Functions</button></div>
      <div class="tray" data-tray="tables">${pal.tables.map((t, i) => card(t, i === 0 || pal.tables.length < 3)).join('')}
        <details class="others"><summary>Other tables</summary>${pal.others.map((t) => card(t, false)).join('')}</details></div>
      <div class="tray" data-tray="filters" hidden>
        ${row('Tests', some(COMPARE))}${rest(COMPARE)}
        ${row('Parameters', pal.binds.map((t) => btn(t)).join(''))}
        ${row('Values', pal.values.map((t) => btn(t)).join(''))}
        ${pal.codes.map(([col, vs]) => row(`<code>${col}</code>`, vs.map((t) => btn(t)).join(''))).join('')}</div>
      <div class="tray" data-tray="more" hidden>
        ${row('Functions', some(FUNCTIONS))}${rest(FUNCTIONS)}
        ${row('Words', some(WORDS))}${rest([...CLAUSES, ...WORDS])}
        ${row('Names to give things', pal.names.map((t) => btn(t)).join(''))}
        ${row('Symbols', SYMBOLS.map((t) => btn(t)).join(''))}</div>
    </section>
  </main>`;

  /* on a phone, one of these three at a time */
  const desk = $('.desk');
  const show = (v) => { desk.dataset.view = v; document.querySelectorAll('.views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v)); };
  document.querySelectorAll('button[data-view]').forEach((b) => { b.onclick = () => { show(b.dataset.view); scrollTo(0, 0); }; });
  show('brief');

  /* editor */
  const ta = $('#sql'), code = $('.editor pre code'), pre = $('.editor pre');
  const paint = () => {
    // The browser hides its caret once a button has been pressed, so draw one
    const at = ta.selectionEnd, away = document.activeElement !== ta && ta.value;
    code.innerHTML = (away ? `${highlight(ta.value.slice(0, at))}<u></u>${highlight(ta.value.slice(at))}` : highlight(ta.value)) + '\n';
    ta.style.height = 'auto'; ta.style.height = `${Math.max(innerWidth < 960 ? 130 : 260, Math.min(ta.scrollHeight + 4, innerWidth < 960 ? 220 : 560))}px`; sync();
  };
  const sync = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; };
  let cleared = null;
  const changed = () => { store.set('drafts', k, ta.value); cleared = null; $('#clear').textContent = 'Clear'; paint(); offer(); };
  const put = ({ text, caret }) => {
    ta.value = text; ta.setSelectionRange(caret, caret); changed();
    const mark = $('u', code); // keep the caret in view
    if (mark) { const x = mark.offsetLeft, y = mark.offsetTop; if (x > ta.scrollLeft + ta.clientWidth - 40 || x < ta.scrollLeft + 20) ta.scrollLeft = Math.max(0, x - ta.clientWidth / 2); if (y > ta.scrollTop + ta.clientHeight - 40 || y < ta.scrollTop) ta.scrollTop = Math.max(0, y - ta.clientHeight / 2); sync(); }
  };
  ta.value = store.get('drafts', k) ?? '';
  ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.oninput = changed; ta.onscroll = sync; ta.onfocus = paint; ta.onblur = paint;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!$('#run').disabled) run(); } };
  // On a touch screen, tapping the query moves the caret; the keyboard only comes up if asked for
  const touch = matchMedia('(pointer: coarse)').matches;
  $('#keyboard').hidden = !touch;
  if (touch) ta.inputMode = 'none';
  $('#keyboard').onclick = (e) => { const on = ta.inputMode === 'none'; ta.inputMode = on ? 'text' : 'none'; e.target.setAttribute('aria-pressed', on); ta.blur(); if (on) ta.focus(); };

  /* the buttons */
  const add = (piece) => put(press(ta.value, ta.selectionStart, ta.selectionEnd, piece));
  const chosen = {};
  // Where a question needs one table twice, offer both aliases from the start
  const twice = (t) => { const a = aliases(q.answer, t).filter(Boolean); return a.length > 1 ? a : []; };
  const choices = (t) => [...new Set([...aliases(ta.value, t).filter(Boolean), ...twice(t)])];
  const alias = (t) => { const a = twice(t).length ? choices(t) : aliases(ta.value, t); if (!a.length) return pal.aliased ? defaultAlias(t) : ''; return a.includes(chosen[t]) ? chosen[t] : a[0]; };
  function offer() { // a table used twice has two aliases, so ask which one the columns are for
    document.querySelectorAll('.card').forEach((el) => {
      const t = el.dataset.table, a = choices(t), now = alias(t);
      $('.as', el).innerHTML = a.length > 1 ? `<div class="keys">${a.map((x) => `<button data-as="${esc(x)}" aria-pressed="${x === now}">${esc(x)}</button>`).join('')}</div>` : now ? `<p>Alias <code>${esc(now)}</code></p>` : '';
    });
  }
  $('.palette').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = b.closest('.card')?.dataset.table, dot = t && alias(t) ? `${alias(t)}.` : '';
    if (b.dataset.tab) {
      document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      document.querySelectorAll('[data-tray]').forEach((x) => { x.hidden = x.dataset.tray !== b.dataset.tab; });
    } else if (b.dataset.piece) add(b.dataset.piece);
    else if (b.dataset.col) add(dot + b.dataset.col.toLowerCase());
    else if (b.dataset.star) add('*');
    else if (b.dataset.from) {
      const got = aliases(ta.value, t), free = twice(t).filter((a) => !got.includes(a));
      const name = free.length ? free[0] : pal.aliased && !got.length ? defaultAlias(t) : '';
      add(t.toLowerCase() + (name ? ` ${name}` : ''));
    }
    else if (b.dataset.as) { chosen[t] = b.dataset.as; offer(); }
  };
  $('#erase').onclick = () => put(erase(ta.value, ta.selectionStart, ta.selectionEnd));
  $('#clear').onclick = () => {
    if (cleared !== null) { put({ text: cleared, caret: cleared.length }); return; }
    if (!ta.value) return;
    const old = ta.value; put({ text: '', caret: 0 }); cleared = old; $('#clear').textContent = 'Undo';
  };
  paint(); offer();

  /* hints */
  const drawHints = () => {
    const n = store.get('hints', k) ?? 0;
    $('#hints').innerHTML = q.hints.slice(0, n).map((h) => `<li>${rich(h)}</li>`).join('') +
      (n > q.hints.length ? `<li>One way to do it:<pre class="sql" tabindex="0"><code>${highlight(q.answer)}</code></pre></li>` : '');
    $('#hint').textContent = n === 0 ? 'Give me a hint' : n < q.hints.length ? 'Another hint' : 'Show me the answer';
    $('#hint').hidden = n > q.hints.length;
  };
  $('#hint').onclick = () => { store.set('hints', k, (store.get('hints', k) ?? 0) + 1); drawHints(); };
  drawHints();

  /* what happens when it's right */
  const outcome = (fresh) => {
    if (!store.get('solved', k)) return;
    const done = closed(c);
    $('#outcome').innerHTML = `<div class="box solved" tabindex="-1">
      ${says('investigator', '', [q.after])}
      ${last && done ? `<h2>Case closed</h2>${says(c.client, c.clientName, c.close)}<h3>Worth remembering in BI Publisher</h3><ul>${c.lessons.map((l) => `<li>${rich(l)}</li>`).join('')}</ul>` : ''}
      <p class="go">${last ? (done ? '<a class="button main" href="#/">Pick another case</a>' : `<a class="button main" href="#/${c.id}/${next(c) + 1}">Finish the open questions</a>`) : `<a class="button main" href="#/${c.id}/${qi + 2}">Next question</a>`}</p>
      <details><summary>See one way to do it</summary><pre class="sql" tabindex="0"><code>${highlight(q.answer)}</code></pre></details></div>`;
    if (fresh) $('.solved').focus();
  };
  outcome(false);

  /* running: one button, which shows the result and checks it at the same time */
  const here = location.hash;
  const say = (kind, html) => { $('#message').innerHTML = html ? `<div class="${kind}">${html}</div>` : ''; };
  async function run() {
    ta.blur();
    if (!ta.value.trim()) { say('error', 'There’s nothing written down yet.'); return; }
    $('#run').disabled = true;
    say('wait', 'Asking…');
    try {
      const r = await ask({ action: 'mark', sql: ta.value, binds: params, caseId: c.id, question: qi });
      if (location.hash !== here) return;
      $('#results').innerHTML = table(r.got);
      const notes = r.got.notes.map((n) => `<p>${esc(n)}</p>`).join('');
      if (r.ok) {
        store.set('solved', k, true);
        show('results');
        say('right', `<p>That’s it. The story holds up.</p>${notes}`);
        document.querySelectorAll('.bar nav a')[qi].classList.add('done');
        outcome(true);
      } else show('results') ?? say('note', `<details ${r.hardcoded ? 'open' : ''}><summary>Not the answer yet. Why?</summary><p>${esc(r.why)}</p></details>${notes}`);
    } catch (e) {
      if (location.hash !== here) return;
      $('#results').innerHTML = '';
      show('sql');
      say(e.kind === 'unsupported' ? 'note' : 'error', `<p>${esc(e.message)}</p>`);
    } finally { if (location.hash === here) $('#run').disabled = dbState !== 'ready'; }
  }
  $('#run').onclick = run;

  const evidence = () => (c.evidence || []).forEach(async (e, i) => {
    if (!e.sql) return;
    try { const r = await ask({ action: 'run', sql: e.sql, binds: params }); const el = $(`#ev-${i}`); if (el && location.hash === here) { r.got.columns = e.columns ?? r.got.columns; el.innerHTML = table(r.got); } } catch { /* the page moved on */ }
  });
  if (dbState === 'ready') evidence(); else document.addEventListener('db-ready', () => { if (location.hash === here) evidence(); }, { once: true });
  showDbState();
}

/* ---------- routing ---------- */

function route() {
  const [, id, n] = location.hash.split('/');
  const c = CASES.find((x) => x.id === id);
  if (!c) home();
  else if (!n) intro(c);
  else casePage(c, Math.min(Math.max(Number(n) || 1, 1), c.questions.length) - 1);
  scrollTo(0, 0);
}
startWorker();
addEventListener('hashchange', route);
route();
