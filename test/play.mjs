// Plays the whole game in a browser. Run: npm run test:play (needs Playwright and `npm run build`).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { CASES } from '../src/js/cases.js';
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

  await type('SELECT nonsense FROM dual'); await page.click('#run'); check(/ORA-00904/.test(await message()), 'bad column shows ORA-00904');
  await type('SELECT MEDIAN(net_pay) FROM xx_payroll_register'); await page.click('#run'); check(/isn't supported in this game/.test(await message()), 'unsupported is explained');
  await type(CASES[0].questions[0].traps[0]); await page.click('#run'); check(/the truth has/.test(await message()), 'wrong answer is refused'); await shot('wrong');
  await type("SELECT '<img src=x onerror=alert(1)>' FROM dual"); await page.press('#sql', 'Control+Enter'); await page.waitForSelector('#results td');
  check(await page.locator('#results img').count() === 0, 'results are escaped');
  await type("SELECT '1043' a, 'Thaddeus Crane' b FROM dual"); await page.click('#run'); await message();
  await page.click('.hints summary');
  for (const s of ['Give me a hint', 'Another hint', 'Another hint', 'Show me the answer']) await page.click(`#hint:has-text("${s}")`);
  check(await page.locator('#hints .sql').count() === 1, 'answer appears after the hints');

  for (const c of CASES) for (const [i, q] of c.questions.entries()) {
    await page.goto(`${url}#/${c.id}/${i + 1}`);
    await page.waitForFunction((x) => document.querySelector('.story h1')?.textContent === x, q.title);
    await page.waitForSelector('#run:not([disabled])');
    await type(q.answer); await page.click('#run');
    const m = await message(); check(/holds up/.test(m), `${c.id} ${i + 1}: ${m}`);
    if (c.id === 'chain' && i === 2) { await page.evaluate(() => scrollTo(0, 0)); await shot('chain'); }
    if (i === c.questions.length - 1) check(await page.locator('text=Case closed').count() === 1, `${c.id} closes`);
  }
  await page.goto(`${url}#/report/1`); await page.waitForSelector('#ev-0 td', { state: 'attached' }); await page.click('.evidence summary'); await shot('evidence');
  check(await page.locator('#ev-0 tbody tr').count() === 18, 'OTBI evidence fills in');

  const slow = 'SELECT COUNT(*) FROM per_all_assignments_m a, per_all_assignments_m b, per_all_assignments_m c, per_all_assignments_m d, per_all_assignments_m e';
  await type(slow); await page.click('#run'); await page.waitForSelector('text=fifteen seconds', { timeout: 25000 });
  await page.waitForSelector('#run:not([disabled])', { timeout: 60000 });
  await type('SELECT COUNT(*) FROM dual'); await page.click('#run'); await page.waitForSelector('#results td'); check(true, 'recovers');

  await page.goto(url); await page.waitForSelector('.cases');
  check(await page.locator('.progress:has-text("Case closed")').count() === 3, 'three cases closed');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const file = await d.path();
  await page.evaluate(() => localStorage.clear()); await page.reload(); check(await page.locator('.progress:has-text("Case closed")').count() === 0, 'progress cleared');
  await page.setInputFiles('#load', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await page.waitForSelector('text=isn’t a Big Select');
  await page.setInputFiles('#load', file); await page.waitForSelector('text=Progress loaded'); check(await page.locator('.progress:has-text("Case closed")').count() === 3, 'progress restored');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const [n, h] of [['m-home', ''], ['m-intro', '#/chain'], ['m-case', '#/ghost/2']]) {
    await page.goto(url + h); await page.waitForTimeout(300); await shot(n);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} has no sideways scroll`);
  }
} finally { await browser.close(); server.kill(); }
console.log(problems.length ? problems.join('\n') : 'Played through all cases: no problems.');
process.exit(problems.length ? 1 : 0);
