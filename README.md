# The Big Select

A hard-boiled detective game for learning Oracle BI Publisher SQL, using the standard Oracle Fusion HCM table names. It runs entirely in the browser: no server, no account.

The firm, the people, the data and the crimes are all invented.

## Cases

| Case | Depth | Practises |
|---|---|---|
| The Name on the Locker | Dry land | Starts from `SELECT *`: columns, `WHERE`, `SYSDATE`, `TRUNC`, a first join |
| The Ghost on the Payroll | Shallow water | Active staff, joins, `GROUP BY`, `NOT EXISTS`, rehires |
| The Report That Lied | Rising tide | Counting with `CASE`, `LAG`, reconciling OTBI with BI Publisher, duplicate causes, backdated changes |
| Chain of Command | Deep water | `CONNECT BY`, organisation trees, tree versions, reporting lines |

## Run it

```bash
npm ci
```

```bash
npm start
```

Then open <http://localhost:8080/>.

## Put it on GitHub Pages

In the repository, go to **Settings > Pages** and set **Source** to **GitHub Actions**. Every push to `main` is then tested and published.

## How it works

- `src/js/translate.js` turns Oracle SQL into Postgres SQL. It refuses what it can't translate faithfully, and the game reports that as a gap in the game, not a mistake by the player.
- `src/js/prelude.js` adds Oracle functions and operators to [PGlite](https://pglite.dev), which is Postgres compiled for the browser.
- `src/js/data.js` builds two sets of books from fixed seeds. An answer has to be right on both, which catches hard-coding.
- `scripts/art.mjs` draws the pixel art in `src/art/`, using one shared palette. Run `npm run art` after changing it.
- `src/js/palette.js` works out the query buttons for each question and where each press lands. The tests build every model answer from buttons alone.
- `src/js/guide.js` explains each piece of SQL the first time a question needs it.
- `src/js/cases.js` holds the stories, questions, hints, model answers and "traps": plausible wrong answers that the tests make sure are refused.

## Tests

| Command | What it does |
|---|---|
| `npm test` | Model answers, traps, and dialect queries against recorded Oracle results |
| `npm run test:oracle` | The same queries against a live Oracle Database Free. Add `-- --write` to refresh the recorded results |
| `npm run test:play` | Plays every case in a browser. Needs Playwright, and `npm run build` first |

## Known differences from Oracle

- Checked against Oracle Database 23. Fusion runs 19c. Where they are known to differ, the game follows the 19c documentation (`ONLY_19C` in `test/dialect.js`), which hasn't been checked on a 19c database.
- Not supported: `PIVOT`, `MODEL`, `MATCH_RECOGNIZE`, XML functions, `MEDIAN`, `LISTAGG ... ON OVERFLOW`, `ROWNUM` beside `ORDER BY`, and PL/SQL.
- Tables carry only the columns the cases need, and only some workers have employment terms rows. On a live system, nearly all do.
- The OTBI panel is a simulation. The game can't run OTBI logical SQL.

Not affiliated with or endorsed by Oracle.
