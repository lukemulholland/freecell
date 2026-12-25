// node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert'), K = require('../engine.js');
const all = s => [...s.t.flat(), ...s.c.filter(c => c >= 0), ...s.f.flatMap((n, q) => Array.from({ length: n }, (_, r) => q * 13 + r))].sort((a, b) => a - b);
const full = Array.from({ length: 52 }, (_, i) => i);
const show = c => 'A23456789TJQK'[K.rank(c)] + 'SHCD'[K.suit(c)];
const every = s => { const ms = []; for (let from = 0; from < 16; from++) for (let count = 1; count < 14; count++) for (let to = 0; to < 16; to++) { const m = { from, count, to }; if (K.legal(s, m)) ms.push(m); } return ms; };
const pos = (t, c = [], f = [0, 0, 0, 0]) => ({ t: Array.from({ length: 8 }, (_, i) => t[i] || []), c: [0, 1, 2, 3].map(i => c[i] ?? -1), f });
const same = (a, b) => a.from === b.from && a.count === b.count && a.to === b.to;

test('deals match the numbered games on Windows', () => {
  const s = K.deal(1);
  assert.equal(s.t.map(p => show(p[0])).join(' '), 'JD 2D 9H JC 5D 7H 7C 5H');
  assert.equal(s.t.map(p => show(p[1])).join(' '), 'KD KC 9S 5S AD QC KH 3H');
  assert.equal(K.deal(617).t.map(p => show(p[0])).join(' '), '7D AD 5C 3S 5S 8C 2D AH');
  for (const n of [1, 617, 11982, 32000]) { assert.deepEqual(all(K.deal(n)), full); assert.deepEqual(K.deal(n).t.map(p => p.length), [7, 7, 7, 7, 6, 6, 6, 6]); }
});
test('the number of cards that move together depends on the free space', () => {
  const run = [7, 19, 5, 17], on = 21; // 8S 7H 6S 5H, 9H
  assert.ok(K.legal(pos([run, [on], [0], [1], [2], [3], [4], [6]]), { from: 0, count: 4, to: 1 }));
  assert.ok(!K.legal(pos([run, [on], [0], [1], [2], [3], [4], [6]], [12, 25]), { from: 0, count: 4, to: 1 }));
  assert.ok(K.legal(pos([run, [on], [0], [1], [2], [3], [4]], [12, 25]), { from: 0, count: 4, to: 1 }));
  assert.ok(!K.legal(pos([[1, ...run], [on], [0], [1], [2], [3], [4]], [12, 25]), { from: 0, count: 4, to: 7 }), 'the empty pile being filled does not count');
});
test('random legal play never loses a card or fails to save, and a tap is always legal', () => {
  for (let g = 1; g <= 200; g++) {
    let s = K.deal(g);
    for (let i = 0; i < 120; i++) {
      const ok = every(s); if (!ok.length) break;
      for (let from = 0; from < 12; from++) for (let count = 1; count < 8; count++) { const m = K.best(s, from, count); if (m) assert.ok(K.legal(s, m)); }
      s = K.settle(K.apply(s, ok[(i * 7919 + g * 31) % ok.length])).s;
      assert.deepEqual(all(s), full); assert.deepEqual(K.unpack(K.pack(s)), s);
    }
  }
});
test('the solver considers every single-card move, or an equal one', () => { // so "no way to win" can be trusted
  for (let g = 1; g <= 150; g++) {
    let s = K.deal(g);
    for (let i = 0; i < 60; i++) {
      const ok = every(s), known = K.moves(s); if (!ok.length) break;
      for (const m of known) assert.ok(K.legal(s, m));
      const cell = s.c.indexOf(-1), empty = s.t.findIndex(p => !p.length);
      for (const m of ok) {
        if (m.count > 1) continue;
        const to = m.to < K.CELL ? s.t[m.to].length ? m.to : empty : m.to < K.HOME ? K.CELL + cell : m.to;
        if (to === empty && m.from < K.CELL && s.t[m.from].length === 1) continue; // swaps one empty pile for another
        assert.ok(known.some(k => same(k, { ...m, to })), JSON.stringify(m));
      }
      s = K.settle(K.apply(s, ok[(i * 7919 + g * 31) % ok.length])).s;
    }
  }
});
test('the solver wins, using only legal moves', () => {
  for (let g = 1; g <= 300; g++) {
    let s = K.deal(g); const r = K.solve(s); assert.equal(r.result, 'won', 'game ' + g);
    for (const m of r.steps) { assert.ok(K.legal(s, m)); s = K.settle(K.apply(s, m)).s; }
    assert.ok(K.won(s));
  }
});
test('the solver never claims a win for the game that has none', () => assert.notEqual(K.solve(K.deal(K.UNWINNABLE)).result, 'won'));
