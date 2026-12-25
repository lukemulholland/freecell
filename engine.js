// FreeCell rules and solver. No page code here, so the tools and tests run it in Node.
//
// Cards are 0..51: rank = c % 13 (ace 0, king 12), suit = c / 13 (spade, heart, club, diamond), odd suits are red.
// A position never changes once made; apply() and settle() return new ones:
//   t  eight piles, top card last
//   c  four free cells, -1 when empty
//   f  cards on each foundation, by suit
// A move is { from, count, to }. Places: 0-7 piles, CELL + 0-3, HOME + suit.
(function (root) {
'use strict';
const CELL = 8, HOME = 12, LIMIT = 30000, DEALS = 32000, UNWINNABLE = 11982; // the only one of the 32000 with no solution
const rank = c => c % 13, suit = c => c / 13 | 0, red = c => suit(c) & 1;

function deal(number) { // the same numbered deals as FreeCell on Windows
  let a = number; const rnd = () => (a = Math.imul(a, 214013) + 2531011 & 0x7fffffff) >> 16;
  const order = [2, 3, 1, 0], deck = Array.from({ length: 52 }, (_, i) => order[i % 4] * 13 + (i >> 2)); // clubs, diamonds, hearts, spades
  const t = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < 52; i++) { const j = rnd() % deck.length, c = deck[j]; deck[j] = deck[deck.length - 1]; deck.pop(); t[i % 8].push(c); }
  return { t, c: [-1, -1, -1, -1], f: [0, 0, 0, 0] };
}
const won = s => s.f[0] + s.f[1] + s.f[2] + s.f[3] === 52;
const onto = (c, d) => rank(d) === rank(c) + 1 && red(d) !== red(c);
const fits = (c, p) => !p.length || onto(c, p[p.length - 1]);
const goesHome = (s, c) => s.f[suit(c)] === rank(c);
const run = p => { let n = p.length ? 1 : 0; while (n && n < p.length && onto(p[p.length - n], p[p.length - n - 1])) n++; return n; }; // cards in order at the end of a pile
// How many cards can move together: really one at a time, parking the rest in free cells and empty piles.
const most = (s, to) => (1 + s.c.filter(c => c < 0).length) << s.t.filter((p, i) => !p.length && i !== to).length;

function cardsAt(s, from, count) { // the cards a move would lift, lowest first
  if (from >= HOME) return [];
  if (from >= CELL) return s.c[from - CELL] >= 0 && count === 1 ? [s.c[from - CELL]] : [];
  const p = s.t[from]; return count > 0 && count <= run(p) ? p.slice(-count) : [];
}
function legal(s, m, anyNumber) { // anyNumber: ignore the limit on cards moved together
  const c = cardsAt(s, m.from, m.count); if (!c.length || m.from === m.to) return false;
  if (m.to >= HOME) return c.length === 1 && m.to === HOME + suit(c[0]) && goesHome(s, c[0]);
  if (m.to >= CELL) return m.from < CELL && c.length === 1 && s.c[m.to - CELL] < 0;
  return fits(c[0], s.t[m.to]) && (anyNumber || c.length <= most(s, m.to));
}
function apply(s, m) {
  const c = cardsAt(s, m.from, m.count), r = { t: s.t.slice(), c: s.c, f: s.f };
  if (m.from >= CELL) { r.c = r.c.slice(); r.c[m.from - CELL] = -1; } else r.t[m.from] = s.t[m.from].slice(0, -m.count);
  if (m.to >= HOME) { r.f = r.f.slice(); r.f[m.to - HOME]++; }
  else if (m.to >= CELL) { r.c = r.c.slice(); r.c[m.to - CELL] = c[0]; }
  else r.t[m.to] = r.t[m.to].concat(c);
  return r;
}
// After each move, cards nothing else could still need go home by themselves. If that's all that's left to do, all of them go.
function settle(s) {
  const sweep = all => {
    const t = s.t.map(p => p.length), c = s.c.slice(), f = s.f.slice(), sent = [];
    const ok = x => { const r = rank(x), o = 1 - red(x); return x >= 0 && f[suit(x)] === r && (all || r < 2 || (f[o] >= r && f[o + 2] >= r)); };
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < 8; i++) if (t[i] && ok(s.t[i][t[i] - 1])) { const x = s.t[i][--t[i]]; f[suit(x)]++; sent.push(x); again = true; }
      for (let i = 0; i < 4; i++) if (ok(c[i])) { sent.push(c[i]); f[suit(c[i])]++; c[i] = -1; again = true; }
    }
    return { s: sent.length ? { t: s.t.map((p, i) => t[i] < p.length ? p.slice(0, t[i]) : p), c, f } : s, sent };
  };
  const all = sweep(true); return won(all.s) ? all : sweep(false);
}

// Where a tapped card should go: home, then onto another card, then a free cell or an empty pile.
function best(s, from, count) {
  const c = cardsAt(s, from, count)[0]; if (c === undefined) return null;
  const can = to => legal(s, { from, count, to }), alone = from < CELL && s.t[from].length === count;
  const pile = s.t.findIndex((p, i) => p.length && can(i)), empty = alone ? -1 : s.t.findIndex((p, i) => !p.length && can(i));
  const cell = from < CELL && !(alone && rank(c) === 12) ? [0, 1, 2, 3].findIndex(i => can(CELL + i)) : -1, park = cell < 0 ? -1 : CELL + cell;
  const to = can(HOME + suit(c)) ? HOME + suit(c) : [pile, ...(rank(c) === 12 ? [empty, park] : [park, empty])].find(i => i >= 0);
  return to === undefined ? null : { from, count, to };
}

// ---------- solver ----------
// Every single-card move is here, so running out of them proves there is no win. Longer runs are shortcuts.
function moves(s) {
  const out = [], { t, c } = s, cell = c.indexOf(-1), empty = t.findIndex(p => !p.length), into = most(s, -1), bare = most(s, empty);
  const add = (from, count, to) => out.push({ from, count, to });
  for (let i = 0; i < 12; i++) {
    const p = i < CELL ? t[i] : null, x = p ? p[p.length - 1] : c[i - CELL]; if (x === undefined || x < 0) continue;
    if (goesHome(s, x)) add(i, 1, HOME + suit(x));
    const n = p ? run(p) : 1;
    for (let j = 0; j < 8; j++) {
      if (j === i || !t[j].length) continue;
      const y = t[j][t[j].length - 1], k = rank(y) - rank(x); // the one length that would fit there
      if (k > 0 && k <= n && k <= into && onto(p ? p[p.length - k] : x, y)) add(i, k, j);
    }
    if (empty >= 0) {
      if (!p) add(i, 1, empty);
      else { const k = Math.min(n, bare); if (p.length > 1) add(i, 1, empty); if (k > 1 && k < p.length) add(i, k, empty); }
    }
    if (p && cell >= 0) add(i, 1, CELL + cell);
  }
  return out;
}
const chars = a => String.fromCharCode(...a.map(c => c + 49));
const key = s => s.t.map(chars).sort().join() + '/' + chars(s.c.slice().sort((a, b) => a - b)) + '/' + s.f;
function distance(s) {
  let h = 0, free = 0;
  for (const p of s.t) {
    if (!p.length) { free++; continue; }
    let low = 99; // cards sitting on top of a lower one have to move first
    for (let i = 0; i < p.length; i++) { const r = rank(p[i]); if (r > low) h += 2; else low = r; if (i && !onto(p[i], p[i - 1])) h += 1; }
  }
  for (let q = 0; q < 4; q++) if (s.f[q] < 13) { const next = q * 13 + s.f[q]; for (const p of s.t) { const i = p.indexOf(next); if (i >= 0) h += p.length - 1 - i; } }
  for (const c of s.c) if (c < 0) free++;
  return h + (52 - s.f[0] - s.f[1] - s.f[2] - s.f[3]) * 2 + (free < 4 ? (4 - free) * (4 - free) : 0);
}
// Best-first search.
// result: 'won' (steps wins the game), 'stuck' (every line was tried and none wins) or 'unsure' (gave up at the limit).
function solve(start, limit = LIMIT) {
  const heap = [], seen = new Set([key(start)]);
  const push = x => { let i = heap.length; while (i) { const p = i - 1 >> 1; if (heap[p].v <= x.v) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
  const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].v < heap[c].v) c++; if (heap[c].v >= x.v) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
  push({ s: start, v: 0, g: 0, m: null, up: null });
  for (let nodes = 0; heap.length; nodes++) {
    if (nodes >= limit) return { result: 'unsure', steps: [], nodes };
    const x = pop();
    if (won(x.s)) { const steps = []; for (let y = x; y.m; y = y.up) steps.push(y.m); return { result: 'won', steps: steps.reverse(), nodes }; }
    for (const m of moves(x.s)) {
      const s = settle(apply(x.s, m)).s, k = key(s); if (seen.has(k)) continue; seen.add(k);
      push({ s, g: x.g + 1, v: x.g + 1 + distance(s), m, up: x });
    }
  }
  return { result: 'stuck', steps: [], nodes: seen.size };
}

// ---------- saving ----------
const dec = x => [...x].map(c => c.charCodeAt(0) - 49);
const pack = s => [...s.t, s.c, s.f].map(chars).join('/');
function unpack(x) { const a = x.split('/').map(dec); return { t: a.slice(0, 8), c: a[8], f: a[9] }; }

const api = { CELL, HOME, LIMIT, DEALS, UNWINNABLE, rank, suit, red, deal, won, run, most, cardsAt, legal, apply, settle, best, moves, solve, pack, unpack };
if (typeof module !== 'undefined') module.exports = api; else root.FreeCell = api;
})(this);
