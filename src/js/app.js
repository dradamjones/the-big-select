import { CASES } from './cases.js';
import { TABLES } from './schema.js';
import { store } from './store.js';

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

const key = (c, i) => `${c.id}.${i + 1}`;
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

/* ---------- front page ---------- */

function home() {
  document.title = 'The Big Select';
  const any = CASES.some((c) => solved(c));
  app.innerHTML = `
  <header class="cover">
    <h1><span>The Big</span> <span>Select</span></h1>
    <p class="tag">Port Verity. Rain. Somebody is lying to the database, and the only way to find out who is to ask it properly, in Oracle SQL.</p>
  </header>
  <main class="home">
    <h2>Open cases</h2>
    <ol class="cases">${CASES.map((c) => `
      <li><a href="#/${c.id}">
        <span class="depth">${c.depth}</span>
        <span class="name">${esc(c.title)}</span>
        <span class="teaches">${esc(c.teaches)}</span>
        <span class="progress">${closed(c) ? 'Closed' : solved(c) ? `${solved(c)} of ${c.questions.length} answered` : `${c.questions.length} questions`}</span>
      </a></li>`).join('')}</ol>
    <section class="about">
      <div><h2>How it works</h2>
      <p>Each case gives you a story, some Oracle Fusion HCM tables and a run of questions. Write a query, look at what comes back, and hand it in when you believe it. Answers are marked on results, never on wording, and then tried on a second set of books you can’t see.</p></div>
      <div><h2>What’s real</h2>
      <p>The table and column names are Oracle’s, cut down to what the cases need. The people, the firm and the crimes are invented. The database runs in your browser and imitates Oracle. If you use something it can’t imitate, it says so and doesn’t mark you wrong.</p></div>
    </section>
    <section class="files"><h2>Your progress</h2>
      <p>It’s kept in this browser only. Save it to a file to move it or keep it safe.</p>
      <p><button id="save" ${any ? '' : 'disabled'}>Save to a file</button> <label class="button">Load from a file<input id="load" type="file" accept=".json,application/json"></label></p>
      <p id="file-msg" role="status"></p>
    </section>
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
}

/* ---------- a case ---------- */

function casePage(c, qi) {
  const q = c.questions[qi];
  const k = key(c, qi);
  const done = store.get('solved', k);
  document.title = `${c.title}: The Big Select`;
  const params = { main: {}, alt: {} };
  for (const p of c.params) for (const d of ['main', 'alt']) params[d][p.name] = { type: p.type, value: p.values[d] };

  app.innerHTML = `
  <header class="bar"><a class="home-link" href="#/">The Big Select</a>
    <h1>${esc(c.title)}</h1>
    <nav aria-label="Questions">${c.questions.map((x, i) => `<a href="#/${c.id}/${i + 1}" class="${store.get('solved', key(c, i)) ? 'done' : ''}" ${i === qi ? 'aria-current="page"' : ''} aria-label="Question ${i + 1}: ${esc(x.title)}${store.get('solved', key(c, i)) ? ', answered' : ''}">${i + 1}</a>`).join('')}</nav>
  </header>
  <main class="desk">
    <article class="paper">
      ${qi === 0 ? `<div class="brief">${paras(c.brief)}</div>` : `<div class="brief previous">${paras([c.questions[qi - 1].after])}</div>`}
      <h2>${esc(q.title)}</h2>
      ${paras(q.text)}
      <p class="wanted"><strong>Columns, in order:</strong> ${q.columns.map(esc).join(', ')}.</p>
      <div id="outcome"></div>
      <details class="hints" ${store.get('hints', k) ? 'open' : ''}><summary>Hints</summary><ol id="hints"></ol><button id="hint"></button></details>
    </article>
    <section class="work" aria-label="SQL">
      <div class="params"><span>Parameters</span>${c.params.map((p) => `<span class="param"><code>:${p.name}</code> = ${esc(p.type === 'date' ? showDate(p.values.main) : p.values.main)} <small>${esc(p.note)}</small></span>`).join('')}<span class="param"><code>SYSDATE</code> = 13-NOV-2026 09:30:00</span></div>
      <div class="editor"><pre aria-hidden="true"><code></code></pre><textarea id="sql" aria-label="Your SQL" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" placeholder="SELECT ..."></textarea></div>
      <div class="actions"><button id="run" data-needs-db>Run query</button><button id="submit" class="main" data-needs-db>Hand it in</button><span class="keys">Ctrl + Enter runs it</span><span id="db-state" role="status"></span></div>
      <div id="message" role="status"></div>
      <div id="results"></div>
    </section>
    <aside class="side" aria-label="Records">
      ${(c.evidence || []).map((e, i) => `<details class="evidence" ${qi === 0 ? 'open' : ''}><summary>Evidence: ${esc(e.title)}</summary><p>${esc(e.note)}</p><pre class="sql"><code>${highlight(e.code)}</code></pre>${e.sql ? `<div id="ev-${i}"><p>Fetching…</p></div>` : ''}</details>`).join('')}
      <h2>Tables</h2>
      <p class="tip">Choose a name to drop it into your query.</p>
      ${Object.entries(TABLES).map(([t, d]) => `<details><summary>${t}</summary><p>${esc(d.note)} <button class="link" data-insert="${t}">Use this table</button></p><ul>${d.columns.map(([n, ty, note]) => `<li><button class="link" data-insert="${n}">${n}</button> <small>${{ n: 'number', t: 'text', d: 'date' }[ty]}</small>${note ? `<span>${esc(note)}</span>` : ''}</li>`).join('')}</ul></details>`).join('')}
    </aside>
  </main>`;

  /* editor */
  const ta = $('#sql'), code = $('.editor pre code'), pre = $('.editor pre');
  const paint = () => { code.innerHTML = highlight(ta.value) + '\n'; ta.style.height = 'auto'; ta.style.height = `${Math.max(230, Math.min(ta.scrollHeight + 4, 560))}px`; sync(); };
  const sync = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; };
  ta.value = store.get('drafts', k) ?? '';
  ta.oninput = () => { store.set('drafts', k, ta.value); paint(); };
  ta.onscroll = sync;
  const insert = (text) => { ta.focus(); ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); ta.oninput(); };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!$('#run').disabled) run(); } };
  app.querySelectorAll('[data-insert]').forEach((b) => { b.onclick = () => insert(b.dataset.insert.toLowerCase()); });
  paint();

  /* hints */
  const drawHints = () => {
    const n = store.get('hints', k) ?? 0;
    $('#hints').innerHTML = q.hints.slice(0, n).map((h) => `<li>${rich(h)}</li>`).join('');
    const b = $('#hint');
    const answer = n > q.hints.length;
    b.textContent = n < q.hints.length ? (n ? 'Another hint' : 'Give me a hint') : 'Show one way to do it';
    b.hidden = answer || (done && n >= q.hints.length);
    if (answer && !done) $('#hints').insertAdjacentHTML('beforeend', `<li>One way to do it:<pre class="sql"><code>${highlight(q.answer)}</code></pre></li>`);
  };
  $('#hint').onclick = () => { store.set('hints', k, (store.get('hints', k) ?? 0) + 1); drawHints(); };
  drawHints();

  /* outcome */
  const outcome = (fresh) => {
    if (!store.get('solved', k)) return;
    const last = qi === c.questions.length - 1;
    $('#outcome').innerHTML = `<div class="solved" tabindex="-1"><p class="stamp">Answered</p>
      ${last ? paras([q.after]) : ''}
      <p>${last ? '' : `<a class="button main" href="#/${c.id}/${qi + 2}">Next: ${esc(c.questions[qi + 1].title)}</a>`}</p>
      <details><summary>Compare with one way to do it</summary><pre class="sql"><code>${highlight(q.answer)}</code></pre></details>
      ${closed(c) ? `<div class="close"><h2>Case closed</h2>${paras(c.close)}<h3>What to take back to BI Publisher</h3><ul>${c.lessons.map((l) => `<li>${rich(l)}</li>`).join('')}</ul><p><a href="#/">Back to the open cases</a></p></div>`
    : last ? '<p>There are still questions open in this case. Pick them up from the numbers at the top.</p>' : ''}</div>`;
    if (fresh) $('.solved').focus();
  };
  outcome(false);

  /* running */
  const here = location.hash;
  const say = (kind, text) => { $('#message').innerHTML = text ? `<p class="${kind}">${esc(text)}</p>` : ''; };
  async function go(action) {
    if (!ta.value.trim()) { say('error', 'There’s nothing written down yet.'); return; }
    const buttons = [$('#run'), $('#submit')];
    buttons.forEach((b) => { b.disabled = true; });
    say('note', action === 'mark' ? 'Checking it against the books…' : 'Asking…');
    try {
      const r = await ask({ action, sql: ta.value, binds: params, caseId: c.id, question: qi });
      if (location.hash !== here) return;
      $('#results').innerHTML = table(r.got);
      if (action === 'mark' && r.ok) {
        store.set('solved', k, true);
        say('right', 'That holds up. Both sets of books agree.');
        document.querySelectorAll('.bar nav a')[qi].classList.add('done');
        outcome(true);
      } else if (action === 'mark') say(r.hardcoded ? 'note' : 'error', r.why);
      else say('note', r.got.notes.join(' '));
    } catch (e) {
      if (location.hash !== here) return;
      $('#results').innerHTML = '';
      say(e.kind === 'unsupported' ? 'note' : 'error', e.message);
    } finally { if (location.hash === here) buttons.forEach((b) => { b.disabled = dbState !== 'ready'; }); }
  }
  const run = () => go('run');
  $('#run').onclick = run;
  $('#submit').onclick = () => go('mark');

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
  else {
    const firstOpen = c.questions.findIndex((_, i) => !store.get('solved', key(c, i)));
    const i = n ? Math.min(Math.max(Number(n) || 1, 1), c.questions.length) - 1 : Math.max(firstOpen, 0);
    if (!n) { history.replaceState(null, '', `#/${c.id}/${i + 1}`); }
    casePage(c, i);
  }
  scrollTo(0, 0);
}
startWorker();
addEventListener('hashchange', route);
route();
