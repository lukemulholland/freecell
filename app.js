(function () {
'use strict';
const K = FreeCell, { CELL, HOME } = K, $ = s => document.querySelector(s);
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'], SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds'];
const SUITS = [ // drawn, not typed: iPhones turn the text symbols into emoji
  'M12 2C7 7 2.5 10 2.5 14c0 2.8 2 4.5 4.3 4.5 1.7 0 3.2-.8 4.1-2.2-.2 2.4-.9 4.2-2.4 5.7h7c-1.5-1.5-2.2-3.3-2.4-5.7.9 1.4 2.4 2.2 4.1 2.2 2.3 0 4.3-1.7 4.3-4.5C21.5 10 17 7 12 2Z',
  'M12 21.5C5 15.5 2 12 2 8.2 2 5.2 4.2 3 6.9 3 9.1 3 11 4.2 12 6.3 13 4.2 14.9 3 17.1 3 19.8 3 22 5.2 22 8.2 22 12 19 15.5 12 21.5Z',
  'M12 2a4.7 4.7 0 0 1 4.2 6.9 4.7 4.7 0 1 1-3 7.9c.3 2 1 3.8 2.3 5.2h-7c1.3-1.4 2-3.2 2.3-5.2a4.7 4.7 0 1 1-3-7.9A4.7 4.7 0 0 1 12 2Z',
  'M12 1.5 20.5 12 12 22.5 3.5 12Z'];
const svg = (d, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}><path d="${d}"/></svg>`;
const name = c => `${RANK_NAMES[K.rank(c)]} of ${SUIT_NAMES[K.suit(c)]}`;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let stats = load('freecell.stats', { played: 0, won: 0, streak: 0, bestStreak: 0, fewest: 0 });
// G is what gets saved: hist holds every position so far, the last being the current one.
let G = null, s = null, note = '', plan = [], checking = 0, drag = null, dropped = 0;
const save = () => store('freecell.game', G);

// ---------- playing ----------
const STUCK = 'No way to win from here. Undo a few moves, or start a new game.';
function anyDeal() { let n; do n = 1 + crypto.getRandomValues(new Uint32Array(1))[0] % K.DEALS; while (n === K.UNWINNABLE || G && n === G.number); return n; }
function newGame(number) {
  number = number || anyDeal();
  if (G && G.counted && !G.won) { stats.streak = 0; store('freecell.stats', stats); }
  G = { v: 1, number, hist: [K.pack(K.deal(number))], counted: false, won: false };
  start(`Game ${number}. Tap a card to move it, or drag it.`);
}
function start(text) {
  stop(); s = K.unpack(G.hist[G.hist.length - 1]); plan = []; note = text; save();
  for (const e of cards) { e.classList.remove('move'); put(e, L.X(3) + L.step / 2, L.H + L.h); }
  void $('#table').offsetWidth; render(true);
}
function play(m, text) {
  if (!K.legal(s, m)) return false;
  const step = plan[0]; plan = step && step.from === m.from && step.to === m.to && step.count === m.count ? plan.slice(1) : [];
  const r = K.settle(K.apply(s, m)); s = r.s; G.hist.push(K.pack(s)); note = text || '';
  if (!G.counted) { G.counted = true; stats.played++; store('freecell.stats', stats); }
  if (K.won(s)) win(r.sent.length); else look();
  save(); render(false, r.sent); return true;
}
function look() { // once things go quiet, say so if there is no way left to win
  clearTimeout(checking);
  checking = setTimeout(() => { if (!plan.length && !drag && !K.won(s) && K.solve(s, 1500).result === 'stuck') { note = STUCK; render(); } }, 500);
}
function undo() {
  if (drag || G.hist.length < 2 || K.won(s)) return;
  G.hist.pop(); s = K.unpack(G.hist[G.hist.length - 1]); plan = []; note = ''; clearTimeout(checking); save(); render();
}
function hint() {
  if (drag || K.won(s)) return;
  let sure = 'Hint: ', m = plan[0];
  if (!m) { const r = K.solve(s); plan = r.steps; m = plan[0]; if (r.result === 'stuck') { note = STUCK; return render(); } }
  if (!m) { m = K.moves(s)[0]; sure = 'No sure win in sight, but you could '; }
  const c = K.cardsAt(s, m.from, m.count), p = s.t[m.to], on = p && p[p.length - 1], f = m.to - HOME;
  note = `${sure}move the ${name(c[0])} ${m.to >= HOME ? 'home' : m.to >= CELL ? 'to a free cell' : on === undefined ? 'to the empty pile' : 'onto the ' + name(on)}.`;
  render(); c.map(x => cards[x]).concat(on !== undefined ? cards[on] : f >= 0 && s.f[f] ? cards[f * 13 + s.f[f] - 1] : spots[m.to]).forEach(e => e.classList.add('glow'));
}
function stop() { clearTimeout(checking); endParty(); }
function win(flying) {
  clearTimeout(checking); note = 'You won!'; const count = G.hist.length - 1; let record = false;
  if (!G.won) {
    G.won = true; stats.won++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    record = stats.fewest > 0 && count < stats.fewest; stats.fewest = stats.fewest ? Math.min(stats.fewest, count) : count; store('freecell.stats', stats);
  }
  party(() => open('You won!', [para(`Game ${G.number}: all 52 cards home in ${count} moves.${record ? ' That’s your fewest yet.' : ''}`), stats.streak > 1 ? para(`${stats.streak} wins in a row.`) : null,
    btn('New game', () => { close(); newGame(); }, 'primary'), btn('Your record', statScreen), btn('Close', close)]), calm.matches ? 0 : flying * SEND);
}

// ---------- drawing ----------
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids.filter(k => k != null)); return e; };
const cards = [], spots = []; // spots: 0-7 piles, 8-11 free cells, 12-15 home
const SEND = 70; // ms between cards going home by themselves
let L = {};
function build() {
  for (let i = 0; i < 12; i++) spots[i] = el('button', { className: 'spot', type: 'button', tabIndex: -1, ariaLabel: i < CELL ? `Empty pile ${i + 1}` : `Free cell ${i - CELL + 1}` });
  for (let q = 0; q < 4; q++) spots[HOME + q] = el('button', { className: 'spot', type: 'button', tabIndex: -1, ariaLabel: `Home for ${SUIT_NAMES[q]}`, innerHTML: svg(SUITS[q]) });
  spots.forEach((e, i) => { e.dataset.spot = i; $('#table').append(e); });
  for (let c = 0; c < 52; c++) {
    const e = cards[c] = el('button', { className: 'card' + (K.red(c) ? ' red' : ''), type: 'button', innerHTML: `<b${K.rank(c) === 9 ? ' class="ten"' : ''}>${RANKS[K.rank(c)]}</b>${svg(SUITS[K.suit(c)], 's')}${svg(SUITS[K.suit(c)], 'l')}` });
    e.dataset.c = c; $('#table').append(e);
  }
}
const put = (e, x, y) => { e.style.transform = `translate(${x}px,${y}px)`; };
function measure() {
  const W = $('#table').clientWidth, H = $('#table').clientHeight, gap = 3;
  const w = Math.floor(Math.min((W - gap * 7) / 8, H * .17)), h = Math.round(w * 1.42), step = w + Math.min(gap + 10, (W - w * 8) / 7);
  L = { w, h, H, left: (W - step * 7 - w) / 2, step, top: 3, row: h + 16 };
  document.documentElement.style.setProperty('--cw', w + 'px'); document.documentElement.style.setProperty('--ch', h + 'px');
  const X = i => L.left + i * step; L.X = X;
  for (let i = 0; i < 8; i++) { put(spots[i], X(i), L.row); put(spots[CELL + i], X(i), L.top); } // free cells on the left, home on the right
}
function layout() { // where every card sits: [card, x, y, place, cards from here to the end of the pile if they can move together]
  const out = [];
  for (let q = 0; q < 4; q++) for (let r = 0; r < s.f[q]; r++) out.push([q * 13 + r, L.X(4 + q), L.top, HOME + q, 0]);
  s.c.forEach((c, i) => { if (c >= 0) out.push([c, L.X(i), L.top, CELL + i, 1]); });
  s.t.forEach((p, i) => {
    const up = Math.min(L.h * .46, (L.H - L.row - L.h - 4) / Math.max(1, p.length - 1)), n = K.run(p);
    p.forEach((c, k) => out.push([c, L.X(i), L.row + k * up, i, p.length - k <= n ? p.length - k : 0]));
  });
  return out;
}
let where = [];
function render(dealing, sent = []) {
  if (!s) return;
  const old = where; where = [];
  document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
  layout().forEach(([c, x, y, from, count], z) => {
    const e = cards[c], was = old[c]; where[c] = { x, y, from, count, z };
    e.classList.remove('lift'); if (was || dealing) e.classList.add('move'); // no sliding when a saved game opens
    const moved = dealing || !was || was.x !== x || was.y !== y || e.dataset.dragged, turn = sent.indexOf(c);
    delete e.dataset.dragged;
    if (moved) {
      const wait = calm.matches ? 0 : dealing ? (z - from) * 3 + from * 25 : turn < 0 ? 0 : 120 + turn * SEND;
      clearTimeout(e.settle); e.style.transitionDelay = wait ? wait + 'ms' : ''; e.style.zIndex = dealing ? 100 + z : turn < 0 ? 100 + z : 200 + turn;
      e.settle = setTimeout(() => { e.style.zIndex = where[c].z + 1; e.style.transitionDelay = ''; }, 230 + wait);
    } else if (!e.style.transitionDelay) { clearTimeout(e.settle); e.style.zIndex = z + 1; }
    put(e, x, y);
    e.tabIndex = count ? 0 : -1;
    e.setAttribute('aria-label', name(c)[0].toUpperCase() + name(c).slice(1) + (from >= HOME ? ', home' : from >= CELL ? ', in a free cell' : `, pile ${from + 1}`));
    e.setAttribute('aria-hidden', from >= HOME && c % 13 < s.f[from - HOME] - 1 ? 'true' : 'false');
  });
  $('#moves').textContent = G.hist.length - 1; $('#home').textContent = s.f.reduce((a, b) => a + b) + '/52';
  const over = K.won(s);
  $('#status').textContent = note;
  $('#undoBtn').disabled = G.hist.length < 2 || over; $('#hintBtn').disabled = over; $('#newBtn').classList.toggle('primary', over);
}

// ---------- moving cards ----------
function run(c) { const w = where[c]; return K.cardsAt(s, w.from, w.count); }
function down(e) {
  if (drag || !s || K.won(s) || (e.button && e.button !== 0)) return;
  const t = e.target.closest('.card'); if (!t) return;
  const c = +t.dataset.c, w = where[c]; if (!w || !w.count) return;
  drag = { c, from: w.from, count: w.count, run: run(c), id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
}
function move(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) { if (Math.hypot(dx, dy) < 8) return; drag.on = true; document.querySelectorAll('.glow').forEach(x => x.classList.remove('glow')); }
  drag.run.forEach((c, i) => { const el = cards[c], w = where[c]; clearTimeout(el.settle); el.classList.remove('move'); el.classList.add('lift'); el.style.zIndex = 200 + i; put(el, w.x + dx, w.y + dy); });
  drag.dx = dx; drag.dy = dy;
}
function aim(d, anyNumber) { // the allowed place the lifted card overlaps most
  const x = where[d.c].x + d.dx, y = where[d.c].y + d.dy; let top = 0, hit = null;
  const over = (tx, ty, th) => Math.max(0, Math.min(x, tx) + L.w - Math.max(x, tx)) * Math.max(0, Math.min(y + L.h, ty + th) - Math.max(y, ty));
  const list = s.t.map((p, i) => [i, L.X(i), L.row, L.H - L.row]);
  for (let q = 0; q < 4; q++) list.push([CELL + q, L.X(q), L.top, L.h], [HOME + K.suit(d.c), L.X(4 + q), L.top, L.h]); // any home space will do
  for (const [to, tx, ty, th] of list) { const m = { from: d.from, count: d.count, to }, a = over(tx, ty, th); if (a > top && K.legal(s, m, anyNumber)) { top = a; hit = m; } }
  return top > L.w * L.h * .12 ? hit : null;
}
function up(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; if (!d.on) return; // a tap: the click handler deals with it
  dropped = Date.now(); d.run.forEach(c => { cards[c].dataset.dragged = 1; });
  const m = e.type === 'pointercancel' ? null : aim(d);
  if (m && play(m)) return;
  const far = !m && e.type !== 'pointercancel' && aim(d, true); if (far) note = tooMany(far);
  render();
}
const tooMany = m => { const n = K.most(s, m.to); return `There’s only room to move ${n === 1 ? 'one card' : n + ' cards'} at once. Free up a cell or a pile to move more.`; };
function tap(e) {
  if (Date.now() - dropped < 350 || !s || K.won(s)) return;
  const t = e.target.closest('.card'); if (!t) return;
  const c = +t.dataset.c, w = where[c]; if (w.from >= HOME) return;
  const m = w.count && K.best(s, w.from, w.count);
  if (m) return play(m);
  const far = w.count > 1 && s.t.map((p, to) => ({ from: w.from, count: w.count, to })).filter(m => K.legal(s, m, true) && (s.t[m.to].length || w.count < s.t[w.from].length)).sort((a, b) => K.most(s, b.to) - K.most(s, a.to))[0];
  note = !w.count ? `The ${name(c)} is stuck under other cards.` : far ? tooMany(far) : `The ${name(c)} has nowhere to go yet.`; render();
  for (const x of w.count ? run(c) : [c]) { const q = cards[x]; q.classList.remove('nope'); void q.offsetWidth; q.classList.add('nope'); }
}

// ---------- winning ----------
let partyEnd = null;
function endParty() { if (partyEnd) partyEnd(true); }
function party(done, wait) { // the cards bounce off the table
  const cv = $('#party'), timer = calm.matches ? setTimeout(() => partyEnd(), 500) : 0;
  let frame = 0;
  partyEnd = quiet => { partyEnd = null; clearTimeout(timer); cancelAnimationFrame(frame); cv.hidden = true; cv.onclick = null; if (!quiet) done(); };
  if (calm.matches) return;
  const g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), box = $('#table').getBoundingClientRect(), W = innerWidth, H = innerHeight, paths = SUITS.map(d => new Path2D(d));
  cv.hidden = false; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr); cv.onclick = () => partyEnd && partyEnd();
  const queue = []; for (let r = 12; r >= 0; r--) for (let q = 0; q < 4; q++) queue.push(q * 13 + r);
  const face = (c, x, y) => {
    g.fillStyle = '#fffdf4'; g.strokeStyle = '#0b2420'; g.lineWidth = 1; g.beginPath(); if (g.roundRect) g.roundRect(x, y, L.w, L.h, L.w * .13); else g.rect(x, y, L.w, L.h); g.fill(); g.stroke();
    g.fillStyle = K.red(c) ? '#c0201c' : '#16211d'; g.font = `800 ${L.w * .47}px ui-rounded,-apple-system,sans-serif`; g.textBaseline = 'top'; g.fillText(RANKS[K.rank(c)], x + L.w * .07, y + L.w * .1);
    g.save(); g.translate(x + L.w * .24, y + L.h * .93 - L.w * .52); g.scale(L.w * .52 / 24, L.w * .52 / 24); g.fill(paths[K.suit(c)]); g.restore();
  };
  const live = []; let t0 = 0, last = 0, next = 0;
  const tick = t => {
    if (!t0) { t0 = last = t; }
    const dt = Math.min(t - last, 40) / 16.7; last = t;
    if (queue.length && t - t0 > wait + 450 + next * 95) { const c = queue.shift(); next++; const dir = Math.random() < .3 ? -1 : 1; live.push({ c, x: box.left + L.X(4 + K.suit(c)), y: box.top + L.top, vx: dir * (1.5 + Math.random() * 4), vy: -Math.random() * 5 }); }
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i]; p.vy += .5 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > H - L.h) { p.y = H - L.h; p.vy *= -.78; }
      face(p.c, p.x, p.y); if (p.x < -L.w || p.x > W) live.splice(i, 1);
    }
    if (!queue.length && !live.length || t - t0 > wait + 9000) return partyEnd && partyEnd();
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

// ---------- dialogs ----------
const dlg = $('#dlg');
function open(title, kids) { $('#dlgBody').replaceChildren(el('h2', { id: 'dlgTitle' }, title), ...kids.filter(Boolean)); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const close = () => { if (dlg.open) dlg.close(); };
dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
const btn = (text, fn, cls) => el('button', { type: 'button', className: 'btn ' + (cls || ''), onclick: fn }, text);
const para = (t, cls) => el('p', { className: cls || '' }, t);
function newScreen() {
  const going = G && G.hist.length > 1 && !K.won(s), field = el('input', { className: 'field', id: 'number', type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', enterKeyHint: 'go' });
  const said = para('Every number from 1 to 32000 is its own deal, the same ones as FreeCell on Windows.', 'note'), pick = el('form', { hidden: true });
  said.setAttribute('role', 'status');
  pick.onsubmit = e => {
    e.preventDefault(); const n = /^\d+$/.test(field.value.trim()) ? +field.value : 0;
    if (n < 1 || n > K.DEALS) { said.textContent = 'Type a number from 1 to 32000.'; return field.focus(); }
    if (n === K.UNWINNABLE && pick.dataset.warned !== '1') { pick.dataset.warned = '1'; said.textContent = 'Game 11982 is the famous one that can’t be won. Tap Deal again if you’d like to try anyway.'; return; }
    close(); newGame(n);
  };
  pick.append(el('label', { className: 'label', htmlFor: 'number' }, 'Game number'), field, said, el('button', { type: 'submit', className: 'btn primary' }, 'Deal'));
  const choose = btn('Choose a game number', () => { choose.hidden = any.hidden = true; pick.hidden = false; field.focus(); }), any = btn('Deal', () => { close(); newGame(); }, 'primary');
  open('New game', [going ? para('This replaces the game in progress.') : null, any, choose, pick, btn('Cancel', close)]);
}
function restart() { G.hist = G.hist.slice(0, 1); close(); start(`Game ${G.number} again, from the start.`); }
function statScreen() {
  const row = (a, b) => el('li', {}, el('span', {}, a), el('b', {}, String(b)));
  open('Your record', [el('ul', { className: 'list' }, row('Played', stats.played), row('Won', stats.won), row('Wins in a row', stats.streak), row('Most in a row', stats.bestStreak), row('Fewest moves to win', stats.fewest || 'None yet')), btn('Done', close)]);
}
function helpScreen() {
  open('How to play', [para('Get all 52 cards home: the four spaces at the top right, one for each suit, from ace up to king.'),
    para('In the eight piles, cards go down in order and swap colour each time, so a red 6 goes on a black 7. Any card can go in an empty pile.'),
    para('The four spaces at the top left are free cells. Each one can hold any single card until you need it.'),
    para('Tap a card and it goes to the best place it fits. To choose the place yourself, drag it.'),
    para('You can move a run of cards together if there’s room. With nothing free you can move one, and each free cell adds one more. An empty pile doubles it.'),
    para('Cards you no longer need go home by themselves.'),
    para('Undo goes back as far as you want. Hint shows a good next move.'), btn('Done', close)]);
}
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let offline = false;
function menu() {
  open('FreeCell', [para(`This is game ${G.number}.`), offline ? para('✓ Saved on this phone. Works in flight mode.', 'note') : para('Not saved for offline play yet. Keep this open for a moment with internet on.', 'note'),
    standalone() ? null : para('To install on iPhone: in Safari tap Share, then Add to Home Screen. Open it from the new icon once before you fly.', 'note'),
    btn('Back to the game', close, 'primary'), btn('New game', newScreen), G.hist.length > 1 ? btn('Start this deal again', restart) : null, btn('Your record', statScreen), btn('How to play', helpScreen)]);
}

// ---------- start ----------
build(); measure();
$('#table').addEventListener('pointerdown', down); $('#table').addEventListener('click', tap);
addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
document.addEventListener('gesturestart', e => e.preventDefault());
new ResizeObserver(() => { measure(); render(); }).observe($('#table'));
$('#menuBtn').onclick = menu; $('#undoBtn').onclick = undo; $('#hintBtn').onclick = hint;
$('#newBtn').onclick = () => { newScreen(); };
G = load('freecell.game', null);
try { if (G && G.v === 1) { s = K.unpack(G.hist[G.hist.length - 1]); render(); } else G = null; } catch { G = null; }
if (!G) newGame();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { offline = true; if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); }).catch(() => {});
}
})();
