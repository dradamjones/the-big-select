// Plays the whole game in a browser. Run: npm run test:play (needs Playwright and `npm run build`).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { CASES } from '../src/js/cases.js';
import { lex, aliases, defaultAlias } from '../src/js/palette.js';
import { TABLES } from '../src/js/schema.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.env.SHOTS;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '8099' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.once('data', r));
const browser = await chromium.launch();
const problems = [];
const check = (ok, what) => { if (!ok) { problems.push(what); console.log('FAILED', what); } };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
  const url = 'http://localhost:8099/';
  await page.goto(url); await page.evaluate(() => document.fonts.ready); await shot('home');
  let t = Date.now();
  await page.click('.cases a'); await page.waitForSelector('.intro'); await shot('intro'); await page.click('text=Take the case'); await page.waitForSelector('#run:not([disabled])', { timeout: 60000 });
  console.log(`database ready in ${Date.now() - t} ms`);
  const type = (s) => page.fill('#sql', s);
  const message = async () => { await page.waitForFunction(() => { const m = document.querySelector('#message > div'); return m && !/^Asking/.test(m.textContent); }); return page.textContent('#message'); };

  check(!await page.isVisible('#keyboard'), 'no keyboard button on a desktop');
  await type('SELECT nonsense FROM dual'); await page.click('#run'); check(/ORA-00904/.test(await message()), 'bad column shows ORA-00904');
  await type('SELECT MEDIAN(net_pay) FROM xx_payroll_register'); await page.click('#run'); check(/isn't supported in this game/.test(await message()), 'unsupported is explained');
  await type(CASES[0].questions[0].traps[0]); await page.click('#run'); check(/the truth has/.test(await message()), 'wrong answer is refused'); await shot('wrong');
  await type("SELECT '<img src=x onerror=alert(1)>' FROM dual"); await page.press('#sql', 'Control+Enter'); await page.waitForSelector('#results td');
  check(await page.locator('#results img').count() === 0, 'results are escaped');
  await type("SELECT '1043' a, 'Thaddeus Crane' b FROM dual"); await page.click('#run'); await message();
  await page.click('.hints summary');
  for (const s of ['Give me a hint', 'Another hint', 'Another hint', 'Show me the answer']) await page.click(`#hint:has-text("${s}")`);
  check(await page.locator('#hints .sql').count() === 1, 'answer appears after the hints');

  // Press the buttons for a model answer, the way a player would, on whatever screen is showing
  const pieces = (sql) => lex(sql).map((x) => x.t.toLowerCase());
  async function build(p, sql) {
    const tab = async (t) => { if (await p.getAttribute(`[data-tab=${t}]`, 'aria-pressed') !== 'true') await p.click(`[data-tab=${t}]`); };
    const open = async (loc) => { for (const d of (await loc.locator('xpath=ancestor-or-self::details').all())) if (await d.getAttribute('open') === null) await d.locator('> summary').click(); };
    await p.fill('#sql', '');
    const ts = lex(sql);
    for (const [i, x] of ts.entries()) {
      const before = await p.evaluate(() => { const t = document.querySelector('#sql'); return t.value.slice(0, t.selectionStart); });
      if (pieces(before).length > i) continue;
      const [a, col] = x.k === 'column' && x.t.includes('.') ? x.t.split('.') : ['', x.t];
      const tables = Object.keys(TABLES).filter((t) => aliases(sql, t).includes(a));
      if (x.k === 'table' || x.k === 'column' || x.t === '*' && ts[i - 1].t === 'SELECT') {
        const t = x.k === 'table' ? x.t.toUpperCase() : x.k === 'column' ? tables.find((y) => TABLES[y].columns.some((z) => z[0] === col.toUpperCase())) : ts[i + 2].t.toUpperCase();
        await tab('tables'); const card = p.locator(`.card[data-table=${t}]`); await open(card);
        if (a && await card.locator('[data-as]').count()) await card.locator(`[data-as="${a}"]`).click();
        await card.locator(x.k === 'table' ? '[data-from]' : x.k === 'column' ? `[data-col=${col.toUpperCase()}]` : '[data-star]').click();
        continue;
      }
      const b = p.locator('.palette').locator(`[data-piece="${x.t.replace(/"/g, '\\"')}"]`);
      let hit = false;
      for (const t of ['', 'filters', 'more']) { if (t) await tab(t); for (const y of await b.all()) if (await y.isVisible()) { await y.click(); hit = true; break; } if (hit) break; }
      if (!hit) throw new Error(`no button in sight for ${x.t}`);
    }
    const got = await p.inputValue('#sql');
    check(pieces(got).join(' ') === pieces(sql).join(' '), `buttons build the answer, not: ${got}`);
  }

  const began = Date.now();
  // each case in its own window, all at once
  const saved = await Promise.all(CASES.map(async (c) => {
    const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    p.on('pageerror', (e) => problems.push(`${c.id} page error: ${e.message}`));
    for (const [i, q] of c.questions.entries()) {
    await p.goto(`${url}#/${c.id}/${i + 1}`);
    await p.waitForFunction((x) => document.querySelector('.story h1')?.textContent === x, q.title);
    await p.waitForSelector('#run:not([disabled])', { timeout: 60000 });
    if (!/^WITH|\(SELECT haou/.test(q.answer.replace(/\s+\(/g, ' ('))) await build(p, q.answer); else await p.fill('#sql', q.answer);
    if (c.id === 'ghost' && i === 1) shots && await p.screenshot({ path: `${shots}/buttons.png` });
    await p.click('#run');
    await p.waitForFunction(() => { const m = document.querySelector('#message > div'); return m && !/^Asking/.test(m.textContent); }); const m = await p.textContent('#message'); check(/holds up/.test(m), `${c.id} ${i + 1}: ${m}`);
    if (q.key === 'chain.3') { await p.evaluate(() => scrollTo(0, 0)); shots && await p.screenshot({ path: `${shots}/chain.png` }); }
    if (i === c.questions.length - 1) check(await p.locator('text=Case closed').count() === 1, `${c.id} closes`);
  }
    const state = await p.evaluate(() => localStorage.getItem('the-big-select'));
    await p.context().close();
    return JSON.parse(state);
  }));
  // bring the four sets of progress together on the first page
  await page.goto('about:blank'); await page.goto(url);
  await page.evaluate((all) => localStorage.setItem('the-big-select', JSON.stringify({ version: 1, solved: Object.assign({}, ...all.map((x) => x.solved)), drafts: {}, hints: {} })), saved);
  await page.reload();
  console.log(`every question answered in ${Date.now() - began} ms`);
  await page.goto(`${url}#/report/1`); await page.waitForSelector('#ev-0 td', { state: 'attached' }); await page.click('.evidence summary'); await shot('evidence');
  check(await page.locator('#ev-0 tbody tr').count() === 18, 'OTBI evidence fills in');

  const slow = 'SELECT COUNT(*) FROM per_all_assignments_m a, per_all_assignments_m b, per_all_assignments_m c, per_all_assignments_m d, per_all_assignments_m e';
  await type(slow); await page.click('#run'); await page.waitForSelector('text=fifteen seconds', { timeout: 25000 });
  await page.waitForSelector('#run:not([disabled])', { timeout: 60000 });
  await type('SELECT COUNT(*) FROM dual'); await page.click('#run'); await page.waitForSelector('#results td'); check(true, 'recovers');

  await page.goto(url); await page.waitForSelector('.cases');
  check(await page.locator('.progress:has-text("Case closed")').count() === 4, 'four cases closed');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = await d.path();
  await page.evaluate(() => localStorage.clear()); await page.reload(); check(await page.locator('.progress:has-text("Case closed")').count() === 0, 'progress cleared');
  await page.setInputFiles('#load', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await page.waitForSelector('text=isn’t a Big Select');
  await page.setInputFiles('#load', file); await page.waitForSelector('text=Progress loaded'); check(await page.locator('.progress:has-text("Case closed")').count() === 4, 'progress restored');

  // the same game on a phone, by touch
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
  phone.on('pageerror', (e) => problems.push(`phone error: ${e.message}`));
  const snap = async (n) => { if (shots) await phone.screenshot({ path: `${shots}/${n}.png` }); check(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} has no sideways scroll`); };
  await phone.goto(url); await phone.waitForSelector('.cases'); await snap('m-home');
  await phone.goto(`${url}#/locker`); await phone.waitForSelector('.intro'); await snap('m-intro');
  for (const n of [3, 10]) {
    await phone.goto(`${url}#/locker/${n}`); await phone.waitForSelector('text=Write the query'); await snap(`m-brief-${n}`);
    await phone.click('text=Write the query'); await phone.waitForSelector('#run:not([disabled])', { timeout: 30000 });
    await build(phone, CASES[0].questions[n - 1].answer); await phone.evaluate(() => scrollTo(0, 0)); await snap(`m-sql-${n}`);
    check(await phone.evaluate(() => document.querySelector('#sql').inputMode) === 'none', 'no keyboard unless asked');
    await phone.click('#run'); await phone.waitForSelector('text=holds up'); await snap(`m-results-${n}`);
  }
  await phone.click('.views [data-view=sql]'); await phone.click('#clear'); check(await phone.inputValue('#sql') === '', 'clear'); await phone.click('#clear:has-text("Undo")'); check(await phone.inputValue('#sql') !== '', 'undo clear');
  await phone.click('#erase'); await phone.click('[data-tab=filters]'); await phone.click("[data-piece='=']"); await phone.click('#run'); await phone.waitForSelector('#message .error, #message .note'); await snap('m-error');
  check(await phone.evaluate(() => document.querySelector('#message > div').getBoundingClientRect().bottom <= document.querySelector('.clauses').getBoundingClientRect().top), 'the message doesn’t cover the buttons');
  await phone.goto(`${url}#/ghost/2`); await phone.click('text=Write the query'); await phone.locator('[data-col=JOB_ID]').first().click(); await snap('m-scrolled');
  await phone.goto(`${url}#/chain/6`); await phone.waitForSelector('text=Write the query'); await snap('m-long');
  check(await phone.evaluate(() => { const r = document.querySelector('.editor').getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight; }), 'the query stays in view');
} finally { await browser.close(); server.kill(); }
console.log(problems.length ? problems.join('\n') : 'Played through all cases: no problems.');
process.exit(problems.length ? 1 : 0);
