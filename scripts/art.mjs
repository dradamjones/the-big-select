// Draws the pixel art. Every scene is 384 x 216 real pixels, scaled up in the page
// without smoothing. Run `npm run art` after changing it; the PNGs are committed.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

/* One palette for everything. */
const P = {
  k: '#0a0f1c', n1: '#111a2e', n2: '#1a2742', n3: '#263a5a', n4: '#385475', n5: '#567a94', n6: '#86a6b2', n7: '#bccfcd',
  w: '#f3e9d2', a1: '#5a2f22', a2: '#96512a', a3: '#d98a35', a4: '#f5bd55', a5: '#ffe6a3',
  r1: '#4a1626', r2: '#8f2434', r3: '#d8443f', r4: '#ff8a6b', g1: '#143530', g2: '#24594a', g3: '#4a9070',
  b1: '#241a20', b2: '#3b2a2c', b3: '#5c4138', b4: '#83604a', s1: '#5a3428', s2: '#8c5a40', s3: '#bd8560', s4: '#e6b98c', s5: '#f8dcb4',
};
const rgb = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16))]));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

class Art {
  constructor(w, h, bg = 'k') { this.w = w; this.h = h; this.d = new Array(w * h).fill(bg); let s = 9; this.rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  px(x, y, c) { x |= 0; y |= 0; if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return this.d[(y | 0) * this.w + (x | 0)]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  // v from 0 to 1: how much of the pattern is filled
  dith(x, y, v) { return v > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
  grad(x, y, w, h, ramp) {
    for (let j = 0; j < h; j++) { const t = (j / Math.max(1, h - 1)) * (ramp.length - 1); const k = Math.min(ramp.length - 2, Math.floor(t));
      for (let i = 0; i < w; i++) this.px(x + i, y + j, this.dith(x + i, y + j, t - k) ? ramp[k + 1] : ramp[k]); }
  }
  poly(pts, c) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; const m = y + 0.5; if ((y1 <= m) !== (y2 <= m)) xs.push(x1 + ((m - y1) / (y2 - y1)) * (x2 - x1)); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) typeof c === 'function' ? c(x, y) : this.px(x, y, c);
    }
  }
  oval(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) typeof c === 'function' ? c(x, y) : this.px(x, y, c); }
  line(x1, y1, x2, y2, c) { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1); for (let i = 0; i <= n; i++) this.px(Math.round(x1 + ((x2 - x1) * i) / n), Math.round(y1 + ((y2 - y1) * i) / n), c); }
  // Lighten what's already there, dithered: map says what each colour becomes in the light
  light(shape, strength, map = WARM) { const f = (x, y) => { const v = typeof strength === 'function' ? strength(x, y) : strength; if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.dith(x, y, v)) this.px(x, y, map[this.get(x, y)] ?? this.get(x, y)); }; shape(f); }
  sprite(x, y, rows, key) { rows.forEach((r, j) => [...r].forEach((ch, i) => key[ch] && this.px(x + i, y + j, key[ch]))); }
  text(x, y, s, c, scale = 1) { for (const ch of s) { const g = GLYPH[ch] ?? GLYPH[' ']; g.forEach((r, j) => [...r].forEach((b, i) => b === '#' && this.rect(x + i * scale, y + j * scale, scale, scale, c))); x += (g[0].length + 1) * scale; } return x; }
  png() {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0, o = 0; y < this.h; y++) { raw[o++] = 0; for (let x = 0; x < this.w; x++) for (const v of rgb[this.d[y * this.w + x]]) raw[o++] = v; }
    const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
    const chunk = (t, b) => { const x = Buffer.concat([Buffer.from(t), b]); const o = Buffer.alloc(x.length + 8); o.writeUInt32BE(b.length); x.copy(o, 4); o.writeUInt32BE(crc(x), x.length + 4); return o; };
    const h = Buffer.alloc(13); h.writeUInt32BE(this.w); h.writeUInt32BE(this.h, 4); h[8] = 8; h[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }
}
const WARM = { k: 'b1', n1: 'b2', n2: 'b3', n3: 'b4', n4: 'a2', n5: 'a3', n6: 'a4', b1: 'b2', b2: 'b3', b3: 'b4', b4: 'a2', a2: 'a3', a3: 'a4', a4: 'a5', g1: 'g2', g2: 'g3', n7: 'a5' };
const COOL = { k: 'n1', n1: 'n2', n2: 'n3', n3: 'n4', n4: 'n5', n5: 'n6', b1: 'n2', b2: 'n3', b3: 'n4', b4: 'n5' };
const G = (s) => s.split('/');
const GLYPH = { ' ': G('../../../../..'), A: G('.#./#.#/###/#.#/#.#'), B: G('##./#.#/##./#.#/##.'), C: G('.##/#../#../#../.##'), D: G('##./#.#/#.#/#.#/##.'), E: G('###/#../##./#../###'), F: G('###/#../##./#../#..'), G: G('.##/#../#.#/#.#/.##'),
  H: G('#.#/#.#/###/#.#/#.#'), I: G('#/#/#/#/#'), K: G('#.#/#.#/##./#.#/#.#'), L: G('#../#../#../#../###'), N: G('#..#/##.#/#.##/#..#/#..#'), O: G('.#./#.#/#.#/#.#/.#.'), P: G('##./#.#/##./#../#..'), Q: G('.#./#.#/#.#/.#./..#'),
  R: G('##./#.#/##./#.#/#.#'), S: G('.##/#../.#./..#/##.'), T: G('###/.#./.#./.#./.#.'), U: G('#.#/#.#/#.#/#.#/###'), V: G('#.#/#.#/#.#/#.#/.#.'), Y: G('#.#/#.#/.#./.#./.#.'), M: G('#...#/##.##/#.#.#/#...#/#...#'), Z: G('###/..#/.#./#../###') };

function skyline(a, base, c, { min, max, wMin, wMax, lit, win = 0.2, x0 = 0, x1 = a.w }) {
  for (let x = x0; x < x1;) {
    const w = wMin + Math.floor(a.rnd() * (wMax - wMin)), h = min + Math.floor(a.rnd() * (max - min));
    a.rect(x, base - h, w, h, c);
    if (a.rnd() < 0.35) a.rect(x + (w >> 1) - 3, base - h - 6, 6, 6, c);            // water tank
    if (a.rnd() < 0.3) a.line(x + 4, base - h, x + 4, base - h - 10, c);            // aerial
    if (a.rnd() < 0.4) a.rect(x + 3, base - h - 3, w - 6, 3, c);                     // setback
    for (let j = base - h + 4; j < base - 5; j += 6) for (let i = x + 3; i < x + w - 3; i += 5) if (a.rnd() < win) a.rect(i, j, 2, 3, a.rnd() < 0.75 ? lit[0] : lit[1]);
    x += w + (a.rnd() < 0.2 ? 2 : 0);
  }
}

/* A figure in a hat and long coat, seen from the front, feet at (x, y). About 74 px tall. */
function figure(a, x, y, { coat = ['n1', 'n2', 'b3'], rim = 'a3', hat = true } = {}) {
  const [d, m] = coat;
  a.rect(x - 8, y - 9, 6, 8, 'k'); a.rect(x + 2, y - 9, 6, 8, 'k');                  // legs
  a.rect(x - 10, y - 2, 8, 2, 'k'); a.rect(x + 2, y - 2, 8, 2, 'k');
  a.poly([[x - 9, y - 54], [x + 9, y - 54], [x + 13, y - 48], [x + 14, y - 26], [x + 13, y - 7], [x - 13, y - 7], [x - 14, y - 26], [x - 13, y - 48]], d);
  a.poly([[x + 1, y - 52], [x + 8, y - 53], [x + 11, y - 26], [x + 11, y - 8], [x + 1, y - 8]], m);
  a.rect(x - 11, y - 33, 23, 3, 'k'); a.rect(x - 1, y - 33, 4, 3, rim);               // belt
  a.line(x, y - 50, x, y - 8, 'k');
  a.poly([[x - 9, y - 55], [x - 1, y - 44], [x - 9, y - 43]], m); a.poly([[x + 9, y - 55], [x + 1, y - 44], [x + 10, y - 43]], coat[2]); // lapels
  a.line(x + 13, y - 48, x + 14, y - 26, rim); a.line(x + 14, y - 26, x + 13, y - 8, rim);
  a.rect(x - 4, y - 64, 9, 11, 's1'); a.rect(x + 1, y - 62, 4, 7, 's2');              // face, half lit
  a.poly([[x - 9, y - 58], [x - 3, y - 53], [x - 8, y - 50]], d); a.poly([[x + 10, y - 58], [x + 3, y - 53], [x + 9, y - 50]], m); // collar
  if (hat) { a.rect(x - 11, y - 66, 23, 3, 'k'); a.poly([[x - 7, y - 74], [x + 6, y - 74], [x + 8, y - 66], [x - 7, y - 66]], d); a.rect(x - 7, y - 68, 15, 2, 'k'); a.line(x + 6, y - 73, x + 8, y - 69, rim); a.line(x + 3, y - 66, x + 11, y - 66, rim); }
}

/* ---------- the street: front page ---------- */
function street() {
  const a = new Art(384, 216);
  a.grad(0, 0, 384, 150, ['k', 'n1', 'n2', 'n3', 'n4']);
  for (let i = 0; i < 26; i++) { const x = a.rnd() * 384, y = 10 + a.rnd() * 70, w = 30 + a.rnd() * 60; a.light((f) => a.oval(x, y, w, 3 + a.rnd() * 4, f), 0.35, COOL); }
  skyline(a, 160, 'n3', { min: 40, max: 92, wMin: 14, wMax: 30, lit: ['n5', 'a2'], win: 0.16 });
  skyline(a, 162, 'n2', { min: 28, max: 74, wMin: 18, wMax: 38, lit: ['a3', 'n6'], win: 0.14 });
  // corner building on the right, brick, with a lit bar window and a neon sign
  a.rect(286, 14, 98, 152, 'b1');
  for (let y = 16; y < 120; y += 4) for (let x = 286 + ((y >> 2) & 1) * 4; x < 384; x += 8) { a.rect(x, y, 6, 2, a.rnd() < 0.25 ? 'b3' : 'b2'); }
  a.rect(283, 12, 101, 4, 'b3'); a.rect(283, 16, 101, 2, 'k');
  for (const [x, y, on] of [[318, 26, 0], [346, 26, 1], [318, 58, 1], [346, 58, 0], [318, 90, 0], [346, 90, 0]]) {
    a.rect(x - 2, y - 2, 20, 26, 'k'); a.rect(x, y, 16, 22, on ? 'a3' : 'n2'); if (on) { a.rect(x, y, 16, 9, 'a4'); a.rect(x + 2, y + 2, 5, 5, 'a5'); } else a.line(x + 2, y + 9, x + 8, y + 2, 'n4');
    a.rect(x + 7, y, 1, 22, 'k'); a.rect(x, y + 10, 16, 1, 'k'); a.rect(x - 4, y + 24, 24, 3, 'b4');
  }
  a.rect(286, 120, 98, 5, 'b3'); a.rect(286, 125, 98, 2, 'k');
  a.rect(318, 130, 60, 26, 'k'); a.grad(320, 132, 56, 22, ['a5', 'a4', 'a3', 'a2']);
  for (const x of [330, 345, 362]) { a.oval(x, 146, 3, 3.5, 'b1'); a.rect(x - 4, 149, 8, 6, 'b1'); }
  a.rect(292, 130, 20, 36, 'k'); a.rect(294, 132, 16, 34, 'r1'); a.rect(296, 135, 12, 12, 'a2'); a.rect(307, 150, 2, 2, 'a4');
  a.rect(286, 156, 6, 10, 'b2'); a.rect(312, 156, 72, 10, 'b2');
  // vertical neon
  a.rect(290, 22, 17, 78, 'k'); a.rect(291, 23, 15, 76, 'r1');
  'SELECT'.split('').forEach((ch, i) => { a.text(296, 27 + i * 12, ch, 'r2', 2); a.text(295, 26 + i * 12, ch, 'r4', 2); });
  a.light((f) => a.oval(298, 60, 26, 52, f), (x, y) => 0.55 * (1 - Math.hypot((x - 298) / 26, (y - 60) / 52)), { b1: 'r1', b2: 'r1', b3: 'r2', n2: 'r1', n3: 'r1', n4: 'r2' });
  // pavement and wet road
  a.rect(0, 160, 384, 6, 'n2'); a.rect(0, 166, 384, 9, 'n3'); for (let x = 6; x < 384; x += 26) a.line(x, 166, x - 5, 174, 'n2');
  a.rect(0, 175, 384, 2, 'n5'); a.rect(0, 177, 384, 2, 'k');
  a.grad(0, 179, 384, 37, ['n2', 'n1', 'k']);
  for (let y = 180; y < 216; y++) for (let x = 0; x < 384; x++) {                    // reflections, broken up by row
    const wob = Math.round(Math.sin(y * 1.7) * 3 + Math.sin(y * 0.6) * 2); const c = a.get(Math.min(383, Math.max(0, x + wob)), 172 - (y - 180) * 3.6);
    if (['a3', 'a4', 'a5', 'r3', 'r2', 'n5', 'n6'].includes(c) && a.dith(x, y, 0.75 - (y - 180) / 70)) a.px(x, y, { a5: 'a4', a4: 'a3', a3: 'a2', r3: 'r3', r2: 'r2', n5: 'n4', n6: 'n5' }[c]);
  }
  // street lamp and its cone
  a.light((f) => a.poly([[219, 60], [235, 60], [282, 176], [172, 176]], f), (x, y) => 0.62 - (y - 60) / 300);
  a.light((f) => a.oval(227, 176, 60, 7, f), 0.9);
  a.light((f) => a.oval(227, 60, 26, 20, f), (x, y) => 0.9 * (1 - Math.hypot((x - 227) / 26, (y - 60) / 20)));
  a.rect(258, 48, 3, 126, 'k'); a.rect(256, 166, 7, 8, 'k'); a.rect(260, 52, 1, 112, 'n4'); a.line(258, 48, 250, 44, 'k'); a.rect(228, 43, 24, 2, 'k'); a.rect(226, 44, 3, 8, 'k');
  a.poly([[222, 52], [233, 52], [238, 59], [217, 59]], 'k'); a.rect(220, 59, 15, 3, 'a5'); a.rect(222, 62, 11, 1, 'a4');
  // long shadow, then our investigator
  for (let i = 0; i < 74; i++) a.rect(204 - i * 0.9, 172 + i * 0.22, 14 + i * 0.12, 1, 'k');
  figure(a, 214, 174);
  // parked car
  const c = (x, y) => [x + 8, y];
  a.poly([c(14, 156), c(22, 146), c(38, 134), c(72, 134), c(88, 147), c(116, 150), c(124, 158), c(124, 172), c(10, 172)], 'k');
  a.poly([c(16, 157), c(24, 148), c(86, 149), c(114, 152), c(121, 158), c(121, 164), c(14, 164)], 'n2');
  a.poly([c(30, 146), c(41, 137), c(53, 137), c(53, 147)], 'n4'); a.poly([c(57, 137), c(70, 137), c(81, 147), c(57, 147)], 'n4'); a.line(43, 144, 50, 138, 'n6');
  a.rect(24, 158, 104, 1, 'n5'); a.rect(127, 157, 4, 4, 'a4'); a.rect(20, 157, 3, 4, 'r3'); a.rect(16, 167, 116, 2, 'n4');
  for (const x of [42, 108]) { a.oval(x, 170, 10, 10, 'k'); a.oval(x, 171, 7, 7, 'n1'); a.oval(x, 171, 4, 4, 'n5'); a.oval(x, 171, 2, 2, 'k'); }
  return a;
}

function windowBlind(a, x, y, w, h) {
  a.rect(x - 4, y - 4, w + 8, h + 8, 'b1'); a.rect(x - 2, y - 2, w + 4, h + 4, 'b3');
  a.grad(x, y, w, h, ['n1', 'n2', 'n3', 'n4', 'n5']);
  skyline(a, y + h, 'n2', { min: 18, max: h * 0.75, wMin: 12, wMax: 22, lit: ['a3', 'a2'], win: 0.22, x0: x, x1: x + w - 21 });
  for (let j = y; j < y + h; j += 6) { a.rect(x, j, w, 2, 'n1'); a.rect(x, j + 2, w, 1, 'n5'); }
  a.rect(x + (w >> 1) - 1, y, 2, h, 'b2'); a.rect(x - 6, y + h + 3, w + 12, 4, 'b4'); a.rect(x - 6, y + h + 7, w + 12, 1, 'k');
}
function room(a, wall = ['n1', 'n2', 'n2']) { a.grad(0, 0, 384, 150, wall); a.rect(0, 118, 384, 3, 'b3'); a.rect(0, 121, 384, 30, 'b2'); for (let x = 10; x < 384; x += 34) { a.rect(x, 125, 26, 22, 'b1'); a.rect(x + 1, 126, 24, 1, 'k'); } a.rect(0, 150, 384, 3, 'b3'); a.grad(0, 153, 384, 63, ['b2', 'b1', 'k']); }
function desk(a, x, y, w) { a.rect(x - 4, y, w + 8, 5, 'b4'); a.rect(x - 4, y, w + 8, 1, 'a2'); a.rect(x - 4, y + 5, w + 8, 2, 'k'); a.rect(x, y + 7, w, 60, 'b2'); for (const i of [x + 4, x + w - 52]) for (let j = y + 11; j < 216; j += 15) { a.rect(i, j, 48, 12, 'b3'); a.rect(i, j + 11, 48, 1, 'k'); a.rect(i + 20, j + 5, 8, 2, 'a3'); } a.rect(x + 58, y + 9, w - 116, 58, 'k'); }
function deskLamp(a, x, y) {
  a.light((f) => a.poly([[x - 13, y - 21], [x + 13, y - 21], [x + 46, y], [x - 46, y]], f), 0.6); a.light((f) => a.oval(x, y - 24, 46, 34, f), (i, j) => 0.6 * (1 - Math.hypot((i - x) / 46, (j - y + 24) / 34)));
  a.rect(x - 8, y - 2, 16, 3, 'a2'); a.rect(x - 1, y - 24, 2, 23, 'a3'); a.poly([[x - 9, y - 31], [x + 9, y - 31], [x + 15, y - 22], [x - 15, y - 22]], 'g2'); a.rect(x - 8, y - 30, 16, 2, 'g3'); a.rect(x - 14, y - 22, 28, 1, 'a5');
}
function phone(a, x, y) { a.poly([[x - 8, y], [x + 9, y], [x + 6, y - 7], [x - 5, y - 7]], 'k'); a.oval(x + 0.5, y - 4, 3, 3, 'n5'); a.px(x, y - 4, 'k'); a.rect(x - 10, y - 11, 21, 3, 'k'); a.rect(x - 11, y - 10, 5, 4, 'k'); a.rect(x + 7, y - 10, 5, 4, 'k'); a.rect(x - 8, y - 11, 16, 1, 'n4'); }

/* ---------- the office: The Ghost on the Payroll ---------- */
function office() {
  const a = new Art(384, 216); room(a);
  windowBlind(a, 128, 20, 124, 84);
  a.light((f) => { for (let i = 0; i < 9; i++) a.poly([[262, 24 + i * 11], [372, 40 + i * 11], [372, 45 + i * 11], [262, 28 + i * 11]], f); }, 0.8, COOL); // light through the blind
  // door with frosted glass
  a.rect(22, 34, 58, 117, 'b1'); a.rect(25, 37, 52, 114, 'b3'); a.rect(30, 43, 42, 54, 'k'); a.grad(31, 44, 40, 52, ['a4', 'a3', 'a3', 'a2']); a.text(37, 56, 'THE BIG', 'b1'); a.text(39, 65, 'SELECT', 'b1'); a.rect(35, 74, 31, 1, 'b1'); a.text(33, 79, 'QUERIES', 'b1');
  a.rect(31, 105, 40, 38, 'b2'); a.rect(70, 100, 4, 5, 'a4'); a.light((f) => a.poly([[28, 152], [76, 152], [100, 180], [14, 180]], f), 0.4);
  // hat stand
  a.rect(102, 62, 2, 90, 'b4'); a.line(96, 152, 103, 144, 'b4'); a.line(110, 152, 103, 144, 'b4'); a.line(97, 66, 103, 72, 'b4'); a.line(109, 66, 103, 72, 'b4');
  a.poly([[92, 74], [102, 70], [106, 86], [108, 128], [90, 128]], 'b1'); a.line(93, 76, 91, 126, 'b3');
  // filing cabinets
  for (const x of [296, 332]) { a.rect(x, 92, 34, 60, 'k'); for (let j = 0; j < 4; j++) { a.rect(x + 1, 93 + j * 15, 32, 13, 'g1'); a.rect(x + 1, 93 + j * 15, 32, 1, 'g3'); a.rect(x + 12, 97 + j * 15, 10, 3, 'n6'); a.rect(x + 14, 102 + j * 15, 6, 1, 'a3'); } }
  a.rect(338, 84, 20, 8, 'b4'); a.rect(338, 84, 20, 2, 'w'); a.rect(302, 86, 14, 6, 'b3');
  // the investigator, against the window
  a.poly([[168, 112], [174, 94], [186, 88], [204, 88], [216, 94], [222, 112], [226, 150], [164, 150]], 'k'); a.poly([[196, 90], [204, 89], [215, 95], [221, 112], [223, 140], [212, 140]], 'n1');
  a.rect(186, 70, 18, 19, 'k'); a.rect(197, 74, 6, 12, 's2'); a.rect(200, 75, 3, 9, 's3'); a.rect(174, 67, 42, 4, 'k'); a.poly([[182, 54], [205, 54], [209, 67], [181, 67]], 'n1'); a.rect(181, 64, 28, 3, 'k'); a.line(205, 55, 208, 63, 'a3'); a.line(197, 67, 215, 67, 'a3'); a.poly([[186, 90], [195, 104], [184, 100]], 'n2'); a.poly([[206, 90], [195, 104], [208, 100]], 'b3'); a.line(216, 95, 222, 112, 'a3');
  desk(a, 108, 146, 184); deskLamp(a, 262, 146); phone(a, 142, 146);
  a.rect(170, 142, 9, 5, 'w'); a.rect(179, 143, 2, 3, 'w'); a.rect(171, 142, 7, 1, 'b1');  // coffee
  a.poly([[196, 146], [202, 143], [232, 143], [234, 146]], 'w'); a.rect(206, 144, 18, 1, 'n5'); a.rect(222, 141, 12, 2, 'a4');
  return a;
}

/* ---------- Finance: The Report That Lied ---------- */
function finance() {
  const a = new Art(384, 216); room(a, ['g1', 'g1', 'n1']);
  // wall of filing drawers
  for (let x = 8; x < 128; x += 24) for (let y = 34; y < 150; y += 13) { a.rect(x, y, 23, 12, 'k'); a.rect(x + 1, y + 1, 21, 10, (x * 7 + y) % 5 ? 'b2' : 'b3'); a.rect(x + 7, y + 3, 9, 3, 'n6'); a.rect(x + 9, y + 8, 5, 1, 'a3'); }
  a.rect(56, 86, 23, 12, 'k'); a.rect(52, 88, 31, 13, 'b4'); a.rect(54, 84, 26, 5, 'w'); a.rect(56, 82, 22, 2, 'n7'); a.rect(63, 93, 9, 3, 'a4'); // one drawer open
  a.rect(4, 29, 124, 5, 'b4');
  windowBlind(a, 268, 26, 92, 78);
  a.oval(200, 40, 19, 19, 'b1'); a.oval(200, 40, 17, 17, 'a3'); a.oval(200, 40, 15, 15, 'w'); for (let i = 0; i < 12; i++) a.rect(199.5 + Math.sin(i * Math.PI / 6) * 12.5, 39.5 - Math.cos(i * Math.PI / 6) * 12.5, 1, 1, 'k'); a.line(200, 40, 206, 34, 'k'); a.line(200, 40, 200, 29, 'k'); a.rect(199, 39, 2, 2, 'r3');
  // Osric Bellamy, waistcoat and worry
  const x = 236, y = 150;
  a.poly([[x - 21, y], [x - 22, y - 42], [x - 14, y - 52], [x + 14, y - 52], [x + 22, y - 42], [x + 21, y]], 'n1'); a.poly([[x - 7, y - 52], [x + 7, y - 52], [x + 3, y - 24], [x - 3, y - 24]], 'w'); a.poly([[x - 9, y - 38], [x + 9, y - 38], [x + 12, y], [x - 12, y]], 'n3'); a.poly([[x - 5, y - 40], [x + 5, y - 40], [x, y - 28]], 'w'); a.poly([[x - 2, y - 51], [x + 3, y - 51], [x + 2, y - 30], [x, y - 27], [x - 2, y - 30]], 'r2'); for (let j = y - 22; j < y; j += 7) a.rect(x, j, 2, 2, 'a4');
  a.rect(x - 9, y - 74, 19, 21, 's3'); a.oval(x + 0.5, y - 75, 10, 8, 's4'); a.rect(x - 10, y - 72, 3, 9, 'n6'); a.rect(x + 8, y - 72, 3, 9, 'n6'); a.rect(x - 9, y - 68, 6, 13, 's2'); a.rect(x - 7, y - 68, 6, 5, 'k'); a.rect(x + 2, y - 68, 6, 5, 'k'); a.rect(x - 6, y - 67, 4, 3, 'n7'); a.rect(x + 3, y - 67, 4, 3, 'n7'); a.rect(x - 1, y - 67, 3, 1, 'k'); a.rect(x - 4, y - 59, 10, 2, 'n6'); a.rect(x - 2, y - 56, 6, 1, 's1');
  desk(a, 132, 146, 214); deskLamp(a, 180, 146);
  // two reports, one of them lying
  a.poly([[204, 146], [209, 141], [236, 141], [236, 146]], 'w'); a.rect(211, 143, 18, 1, 'g3'); a.rect(210, 144, 20, 1, 'n5');
  a.poly([[244, 146], [246, 141], [275, 141], [280, 146]], 'w'); a.rect(249, 143, 20, 1, 'n5'); a.rect(250, 144, 22, 1, 'r3'); a.rect(262, 142, 9, 2, 'r3');
  phone(a, 322, 146); a.rect(296, 141, 7, 6, 'n6'); a.rect(297, 142, 5, 4, 'n4');
  return a;
}

/* ---------- the docks: Chain of Command ---------- */
function docks() {
  const a = new Art(384, 216);
  a.grad(0, 0, 384, 140, ['k', 'n1', 'n2', 'n3', 'n4', 'n5']);
  skyline(a, 140, 'n4', { min: 8, max: 40, wMin: 10, wMax: 26, lit: ['n6', 'a3'], win: 0.12 });
  a.light((f) => a.rect.call({ px: f }, 0, 118, 384, 22), 0.35, COOL);
  a.grad(0, 140, 384, 48, ['n3', 'n2', 'n1']);
  for (let i = 0; i < 130; i++) { const y = 141 + a.rnd() * 46; a.rect(a.rnd() * 384, y, 3 + a.rnd() * 14, 1, a.rnd() < 0.5 ? 'n4' : 'n1'); }
  // freighter
  a.poly([[118, 118], [146, 124], [300, 124], [312, 116], [304, 156], [134, 156]], 'k'); a.poly([[122, 121], [146, 127], [300, 127], [309, 120], [306, 134], [128, 134]], 'n2'); a.rect(133, 147, 172, 9, 'r1'); a.rect(133, 146, 172, 1, 'r2');
  a.rect(236, 88, 56, 37, 'k'); a.rect(238, 90, 52, 34, 'n5'); a.rect(238, 90, 52, 2, 'n7'); a.rect(246, 74, 34, 15, 'k'); a.rect(248, 76, 30, 12, 'n6'); for (let i = 0; i < 4; i++) a.rect(251 + i * 7, 79, 4, 4, 'a4'); for (let i = 0; i < 6; i++) a.oval(244.5 + i * 8, 103, 2, 2, i % 3 ? 'a4' : 'n2'); for (let i = 0; i < 6; i++) a.oval(244.5 + i * 8, 114, 2, 2, i % 2 ? 'n2' : 'a3');
  a.rect(256, 50, 16, 25, 'k'); a.rect(258, 52, 12, 22, 'r2'); a.rect(258, 57, 12, 5, 'w'); a.rect(258, 52, 3, 22, 'r1');
  a.rect(160, 78, 3, 47, 'k'); a.line(161, 80, 200, 106, 'k'); a.line(161, 80, 128, 118, 'k'); for (const [x, c] of [[170, 'b3'], [186, 'g2'], [202, 'b3'], [214, 'r2']]) { a.rect(x, 112, 14, 12, 'k'); a.rect(x + 1, 113, 12, 11, c); a.line(x + 2, 114, x + 11, 122, 'k'); }
  for (let y = 157; y < 186; y++) for (let x = 120; x < 312; x++) { const c = a.get(x + Math.round(Math.sin(y * 1.9) * 3), 156 - (y - 156) * 2.6); if (a.dith(x, y, 0.7 - (y - 156) / 60)) a.px(x, y, { a4: 'a3', a3: 'a2', r1: 'r1', r2: 'r1', n5: 'n4', n6: 'n4', k: 'k', n2: 'n1', w: 'n6', n7: 'n5' }[c] ?? null); }
  // warehouse
  a.rect(0, 58, 104, 130, 'b1'); a.poly([[0, 38], [52, 38], [108, 58], [108, 63], [0, 63]], 'k'); a.poly([[0, 41], [51, 41], [100, 58], [0, 58]], 'b3');
  for (let y = 66; y < 186; y += 5) { a.rect(0, y, 104, 1, 'k'); if (y % 3) a.rect(0, y + 1, 104, 1, 'b2'); }
  a.rect(8, 72, 86, 15, 'k'); a.rect(9, 73, 84, 13, 'n6'); a.text(13, 75, 'COLD STORE', 'n1', 2);
  a.rect(20, 118, 52, 70, 'k'); a.grad(22, 120, 48, 68, ['n7', 'n6', 'n5', 'n4']); for (let x = 25; x < 68; x += 6) a.rect(x, 120, 1, 58, 'n5'); a.rect(20, 104, 52, 3, 'k'); a.light((f) => a.poly([[20, 188], [72, 188], [110, 216], [4, 216]], f), 0.6, COOL);
  a.rect(82, 100, 8, 3, 'k'); a.rect(83, 103, 6, 3, 'a5'); a.light((f) => a.poly([[82, 106], [90, 106], [106, 188], [66, 188]], f), 0.45);
  // crane with its chain
  a.rect(338, 34, 5, 154, 'k'); a.rect(358, 34, 5, 154, 'k'); for (let y = 40; y < 184; y += 18) { a.line(342, y, 358, y + 17, 'k'); a.line(358, y, 342, y + 17, 'k'); } a.rect(334, 60, 34, 18, 'k'); a.rect(338, 63, 12, 9, 'a4'); a.rect(337, 62, 14, 1, 'b4');
  a.rect(204, 30, 180, 5, 'k'); a.rect(204, 30, 180, 1, 'n5'); for (let x = 206; x < 338; x += 12) { a.line(x, 35, x + 6, 41, 'k'); a.line(x + 6, 41, x + 12, 35, 'k'); } a.rect(204, 41, 136, 2, 'k'); a.line(350, 10, 206, 30, 'k'); a.line(350, 10, 382, 30, 'k'); a.rect(348, 10, 5, 22, 'k');
  a.rect(218, 43, 10, 4, 'k'); for (let y = 47; y < 92; y += 5) { a.rect(221, y, 4, 4, 'n7'); a.rect(222, y + 1, 2, 2, 'k'); } a.rect(219, 92, 8, 5, 'a3'); a.line(223, 97, 223, 101, 'n7'); a.line(223, 101, 227, 104, 'n7'); a.line(227, 104, 224, 107, 'n7'); a.line(224, 107, 219, 105, 'n7');
  // quay
  a.rect(0, 186, 384, 3, 'n5'); a.rect(0, 189, 384, 27, 'n1'); for (let y = 192; y < 216; y += 8) for (let x = (y & 8) ? 0 : 14; x < 384; x += 28) { a.rect(x, y, 26, 6, 'n2'); a.rect(x, y, 26, 1, 'n3'); }
  a.light((f) => a.poly([[62, 189], [110, 189], [124, 200], [50, 200]], f), 0.7);
  for (const x of [150, 316]) { a.rect(x, 178, 10, 9, 'k'); a.rect(x - 2, 176, 14, 3, 'k'); a.rect(x - 1, 176, 12, 1, 'n5'); }
  figure(a, 118, 200, { rim: 'a4' });
  // Odile Marsh, long coat, folder under the arm
  const x = 178, y = 201; a.rect(x - 6, y - 9, 4, 9, 'k'); a.rect(x + 2, y - 9, 4, 9, 'k'); a.poly([[x - 8, y - 48], [x + 8, y - 48], [x + 11, y - 40], [x + 12, y - 8], [x - 12, y - 8], [x - 11, y - 40]], 'g1'); a.poly([[x - 8, y - 48], [x - 3, y - 48], [x - 5, y - 8], [x - 12, y - 8], [x - 11, y - 40]], 'g2'); a.rect(x - 4, y - 59, 8, 11, 's3'); a.rect(x - 4, y - 58, 3, 8, 's4'); a.rect(x - 5, y - 62, 11, 5, 'n6'); a.rect(x + 3, y - 60, 3, 11, 'n5'); a.rect(x - 6, y - 60, 2, 9, 'n6'); a.rect(x - 5, y - 48, 10, 3, 'r3'); a.rect(x - 11, y - 34, 14, 11, 'a3'); a.rect(x - 11, y - 34, 14, 1, 'a5'); a.rect(x - 9, y - 32, 8, 1, 'b3');
  return a;
}

/* ---------- the locker room: The Name on the Locker ---------- */
function lockers() {
  const a = new Art(384, 216);
  a.grad(0, 0, 384, 160, ['n1', 'n2', 'n3']);
  for (let y = 8; y < 160; y += 9) for (let x = (y % 2) * 9; x < 384; x += 18) { a.rect(x, y, 17, 1, 'n1'); a.rect(x, y, 1, 9, 'n1'); }    // cold tiles
  for (const [y, c] of [[10, 'n4'], [19, 'b3']]) { a.rect(0, y, 384, 5, 'k'); a.rect(0, y + 1, 384, 2, c); for (let x = 30; x < 384; x += 88) a.rect(x, y - 1, 5, 7, 'k'); }
  a.grad(0, 160, 384, 56, ['n2', 'n1', 'k']); for (let x = -40; x < 420; x += 40) a.line(x + 40, 160, x, 215, 'n1'); a.rect(0, 159, 384, 2, 'k');
  for (let i = 0; i < 10; i++) {
    const x = 18 + i * 35, open = i === 6;
    a.rect(x, 52, 34, 110, 'k'); a.rect(x + 1, 53, 32, 107, 'g1');
    if (open) continue;
    a.rect(x + 1, 53, 32, 1, 'g3'); a.rect(x + 1, 53, 1, 107, 'g2'); for (let j = 0; j < 4; j++) { a.rect(x + 9, 60 + j * 4, 16, 1, 'k'); a.rect(x + 9, 144 + j * 4, 16, 1, 'k'); }
    a.rect(x + 11, 82, 12, 6, 'n6'); a.rect(x + 13, 84, 8, 1, 'n3'); a.rect(x + 27, 104, 2, 9, 'n6'); if (i % 3 === 1) a.rect(x + 26, 113, 4, 4, 'a3');
  }
  a.rect(62, 32, 156, 15, 'k'); a.rect(63, 33, 154, 13, 'b3'); a.text(77, 35, 'NIGHT CHILL STORE', 'n7', 2);                                      // faded stencil
  // the open one, with the coat still in it
  a.rect(229, 54, 32, 106, 'k'); a.rect(231, 56, 28, 102, 'b1'); a.rect(231, 64, 28, 2, 'b4'); a.rect(244, 66, 2, 6, 'n6'); a.line(236, 77, 245, 71, 'n6'); a.line(254, 77, 245, 71, 'n6');
  a.poly([[234, 78], [242, 73], [248, 73], [256, 78], [257, 136], [233, 136]], 'a2'); a.poly([[245, 76], [255, 79], [257, 136], [246, 136]], 'a3'); a.line(245, 76, 245, 136, 'a1'); a.poly([[241, 73], [249, 73], [245, 88]], 'a1'); for (const y of [94, 106, 118]) a.rect(247, y, 2, 2, 'a5'); a.rect(249, 109, 6, 1, 'a1'); a.rect(243, 75, 4, 3, 'w');
  a.poly([[263, 53], [286, 47], [286, 170], [263, 161]], 'k'); a.poly([[264, 55], [284, 50], [284, 167], [264, 159]], 'g2'); a.rect(270, 80, 9, 5, 'n6');
  // lamp
  a.light((f) => a.poly([[240, 34], [252, 34], [318, 200], [176, 200]], f), (x, y) => 0.6 - (y - 34) / 420); a.light((f) => a.oval(247, 188, 74, 12, f), 0.8);
  a.rect(245, 0, 2, 26, 'k'); a.poly([[241, 24], [251, 24], [259, 33], [233, 33]], 'k'); a.rect(237, 33, 18, 2, 'a5');
  // bench, and somebody looking
  a.rect(28, 178, 132, 5, 'b4'); a.rect(28, 178, 132, 1, 'a2'); a.rect(28, 183, 132, 2, 'k'); for (const x of [40, 142]) a.rect(x, 185, 5, 20, 'k'); a.rect(66, 170, 12, 8, 'k'); a.rect(68, 171, 8, 6, 'n5');
  figure(a, 196, 200, { rim: 'a4' });
  return a;
}

/* ---------- portraits, 64 x 64, lit from the right ---------- */
function face(draw, bg) { const a = new Art(64, 64); a.grad(0, 0, 64, 64, bg); for (let i = 0; i < 7; i++) a.light((f) => a.poly([[34, 4 + i * 9], [64, i * 9 - 2], [64, i * 9 + 2], [34, 8 + i * 9]], f), 0.5, COOL); draw(a); return a; }
function head(a, [d, m, l, h], { jaw = 0 } = {}) {
  a.rect(26, 42, 13, 12, d); a.rect(33, 42, 6, 11, m);
  a.poly([[19, 20], [45, 20], [46, 34], [43, 43 + jaw], [36, 48 + jaw], [28, 48 + jaw], [21, 43 + jaw], [18, 34]], m);
  a.poly([[19, 20], [28, 20], [26, 34], [29, 48 + jaw], [28, 48 + jaw], [21, 43 + jaw], [18, 34]], d);
  a.poly([[38, 20], [45, 20], [46, 34], [43, 43 + jaw], [39, 45 + jaw], [42, 34]], l); a.line(45, 24, 45, 36, h);
  a.rect(16, 29, 3, 7, d); a.rect(45, 29, 3, 7, l);
  a.line(33, 28, 31, 36, d); a.rect(30, 36, 6, 1, d); a.rect(34, 34, 2, 2, l);
}
function eyes(a, c = 'k', brow = 'k') { for (const x of [23, 36]) { a.rect(x, 29, 6, 3, 'w'); a.rect(x + 2, 29, 3, 3, c); a.rect(x, 28, 6, 1, 'k'); a.rect(x - 1, 24, 8, 2, brow); } }

const portraits = {
  // our investigator: a hat, a collar, and not much else you could swear to
  investigator: face((a) => {
    a.poly([[4, 64], [8, 52], [22, 46], [42, 46], [56, 52], [60, 64]], 'b2'); a.poly([[42, 46], [56, 52], [60, 64], [40, 64]], 'b3');
    head(a, ['b1', 's1', 's2', 's3']); a.rect(19, 20, 27, 14, 'b1'); a.poly([[19, 33], [40, 33], [30, 37], [20, 36]], 'b1'); a.rect(38, 29, 4, 2, 'a4'); a.rect(25, 29, 4, 2, 'n5'); a.rect(29, 41, 9, 1, 'b1'); a.rect(38, 40, 1, 1, 'b1');
    a.poly([[10, 48], [22, 40], [31, 56], [22, 64], [8, 64]], 'b3'); a.poly([[55, 48], [43, 40], [33, 56], [42, 64], [58, 64]], 'b4'); a.line(43, 41, 55, 48, 'a3'); a.poly([[29, 54], [35, 54], [34, 64], [30, 64]], 'r2');
    a.poly([[4, 20], [20, 15], [46, 15], [61, 20], [54, 25], [32, 22], [10, 25]], 'b2'); a.poly([[17, 2], [27, 5], [38, 2], [47, 5], [48, 17], [16, 17]], 'b3'); a.poly([[38, 2], [47, 5], [48, 17], [40, 17]], 'b4'); a.rect(16, 13, 33, 4, 'k'); a.line(46, 16, 60, 20, 'a3'); a.line(46, 5, 48, 12, 'a3');
  }, ['n2', 'n1', 'k']),
  // Ines Calloway: runs People and Payroll, doesn't waste words
  calloway: face((a) => {
    a.poly([[4, 64], [9, 54], [24, 48], [41, 48], [56, 54], [60, 64]], 'r2'); a.poly([[41, 48], [56, 54], [60, 64], [44, 64]], 'r3'); a.poly([[25, 48], [40, 48], [33, 63]], 'w'); a.line(56, 54, 60, 63, 'r4');
    a.poly([[14, 24], [17, 10], [28, 5], [42, 7], [50, 16], [50, 40], [44, 42], [20, 42], [14, 38]], 'k');
    head(a, ['s1', 's2', 's3', 's4']); eyes(a, 'b1'); a.rect(28, 41, 9, 2, 'r2'); a.rect(29, 43, 6, 1, 's3');
    a.poly([[17, 26], [18, 14], [30, 9], [44, 12], [48, 26], [44, 22], [36, 17], [26, 19], [20, 25]], 'k'); a.line(34, 9, 45, 14, 'b3'); a.line(45, 14, 48, 24, 'b3'); a.rect(46, 37, 2, 3, 'a4'); a.rect(17, 37, 2, 3, 'a3');
  }, ['n3', 'n2', 'n1']),
  // Osric Bellamy: Finance
  bellamy: face((a) => {
    a.poly([[2, 64], [7, 53], [24, 47], [41, 47], [58, 53], [62, 64]], 'n1'); a.poly([[41, 47], [58, 53], [62, 64], [46, 64]], 'n3'); a.poly([[24, 47], [41, 47], [38, 64], [28, 64]], 'w'); a.poly([[30, 52], [36, 52], [37, 64], [30, 64]], 'g2'); a.line(58, 53, 62, 63, 'n5');
    head(a, ['s2', 's3', 's4', 's5'], { jaw: 2 }); a.oval(32, 18, 13.5, 12, 's3'); a.oval(36, 16, 8, 8, 's4'); a.rect(38, 10, 4, 2, 's5'); a.rect(15, 21, 4, 12, 'n5'); a.rect(45, 21, 4, 12, 'n7');
    eyes(a, 'n3', 'n6'); for (const x of [21, 34]) { a.rect(x, 27, 10, 1, 'k'); a.rect(x, 33, 10, 1, 'k'); a.rect(x, 27, 1, 7, 'k'); a.rect(x + 9, 27, 1, 7, 'k'); } a.rect(31, 29, 3, 1, 'k'); a.poly([[25, 42], [28, 38], [38, 38], [41, 42], [33, 41]], 'n6'); a.rect(29, 44, 8, 1, 's1'); a.line(24, 20, 40, 20, 's2');
  }, ['g2', 'g1', 'n1']),
  // Wilhelmina Stokes: cold stores, twenty years of them
  stokes: face((a) => {
    a.poly([[2, 64], [7, 52], [22, 46], [43, 46], [58, 52], [62, 64]], 'n3'); a.poly([[43, 46], [58, 52], [62, 64], [44, 64]], 'n4'); a.poly([[20, 46], [45, 46], [47, 54], [33, 58], [18, 54]], 'a2'); a.poly([[34, 46], [45, 46], [47, 54], [34, 58]], 'a3'); a.line(58, 52, 62, 63, 'n6');
    a.rect(15, 22, 5, 24, 'b1'); a.rect(45, 22, 5, 24, 'b3');
    head(a, ['s1', 's2', 's3', 's4'], { jaw: 1 }); eyes(a, 'b1', 'b1'); a.rect(28, 42, 9, 1, 's1'); a.rect(22, 36, 2, 1, 's1'); a.rect(41, 36, 2, 1, 's2');
    a.poly([[16, 23], [17, 11], [26, 4], [40, 4], [48, 11], [49, 23]], 'r2'); a.poly([[36, 4], [40, 4], [48, 11], [49, 23], [40, 23]], 'r3'); a.rect(15, 19, 35, 6, 'r1'); for (let x = 16; x < 50; x += 3) a.rect(x, 19, 1, 6, 'r2'); a.rect(30, 1, 7, 5, 'r3');
  }, ['n5', 'n4', 'n3']),
  // Odile Marsh: internal audit, never known to be wrong
  marsh: face((a) => {
    a.poly([[4, 64], [9, 54], [24, 48], [41, 48], [56, 54], [60, 64]], 'g1'); a.poly([[41, 48], [56, 54], [60, 64], [44, 64]], 'g2'); a.poly([[23, 46], [42, 46], [44, 54], [33, 60], [21, 54]], 'n7'); a.line(56, 54, 60, 63, 'g3');
    a.poly([[13, 26], [16, 11], [28, 5], [42, 6], [51, 15], [52, 42], [44, 44], [20, 44], [12, 42]], 'n5'); a.poly([[42, 6], [51, 15], [52, 42], [46, 43]], 'n6');
    head(a, ['s2', 's3', 's4', 's5']); eyes(a, 'g1', 'n4'); a.rect(29, 42, 9, 1, 'r2'); a.rect(30, 43, 6, 1, 's2');
    a.poly([[17, 28], [17, 14], [30, 8], [45, 11], [48, 28], [44, 19], [24, 18]], 'n6'); a.line(32, 8, 45, 12, 'n7'); a.line(20, 24, 44, 19, 'n5');
    for (const x of [21, 34]) { a.rect(x, 26, 10, 1, 'r3'); a.rect(x, 33, 10, 1, 'r3'); a.rect(x, 26, 1, 8, 'r3'); a.rect(x + 9, 26, 1, 8, 'r3'); } a.rect(31, 28, 3, 1, 'r3');
  }, ['n4', 'n3', 'n2']),
};

const out = new URL('../src/art/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, a] of Object.entries({ street: street(), office: office(), finance: finance(), docks: docks(), lockers: lockers(), ...portraits })) { writeFileSync(new URL(`${name}.png`, out), a.png()); }
console.log('Drew src/art/');
