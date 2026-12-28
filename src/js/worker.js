// The database lives in a worker so a runaway query can be stopped without freezing the page.
import { PGlite } from '../vendor/pglite/index.js';
import { Engine } from './engine.js';
import { CASES } from './cases.js';
import { mark } from './check.js';

const ready = Engine.create(PGlite);
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ failed: e.message }));

onmessage = async ({ data: { id, action, sql, binds, caseId, question } }) => {
  try {
    const engine = await ready;
    const result = action === 'mark'
      ? await mark(engine, sql, CASES.find((c) => c.id === caseId).questions[question], binds)
      : { got: await engine.run(sql, { binds: binds.main }) };
    postMessage({ id, result });
  } catch (e) { postMessage({ id, error: { message: e.message, kind: e.kind ?? 'unsupported' } }); }
};
