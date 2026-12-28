// No bundler: copy src and the few vendored files the page needs into dist.
import { cpSync, mkdirSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(`../${p}`, import.meta.url);
rmSync(at('dist'), { recursive: true, force: true });
cpSync(at('src'), at('dist'), { recursive: true });
mkdirSync(at('dist/vendor/pglite'), { recursive: true });
mkdirSync(at('dist/vendor/fonts'), { recursive: true });
const pg = at('node_modules/@electric-sql/pglite/dist/');
for (const f of readdirSync(pg)) if (/^(index\.js|chunk-.*\.js|pglite\.(wasm|data)|initdb\.wasm)$/.test(f)) cpSync(new URL(f, pg), at(`dist/vendor/pglite/${f}`));
cpSync(at('node_modules/@electric-sql/pglite/LICENSE'), at('dist/vendor/pglite/LICENSE'), { force: true });
let css = '';
for (const [family, slug, weights] of [['League Gothic', 'league-gothic', ['400-normal']], ['Spectral', 'spectral', ['400-normal', '400-italic', '500-normal', '700-normal']], ['IBM Plex Mono', 'ibm-plex-mono', ['400-normal', '500-normal']]]) {
  cpSync(at(`node_modules/@fontsource/${slug}/LICENSE`), at(`dist/vendor/fonts/${slug}-LICENSE`));
  for (const w of weights) {
    const f = `${slug}-latin-${w}.woff2`;
    cpSync(at(`node_modules/@fontsource/${slug}/files/${f}`), at(`dist/vendor/fonts/${f}`));
    const [weight, style] = w.split('-');
    css += `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:swap;src:url(../vendor/fonts/${f}) format("woff2")}\n`;
  }
}
writeFileSync(at('dist/css/fonts.css'), css);
writeFileSync(at('dist/.nojekyll'), '');
console.log('Built dist/');
