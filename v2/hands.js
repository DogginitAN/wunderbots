// Her hands in the story. Anyone on stage can be poked, picked up and put down without stopping the show,
// and once a story there is something to drag, tap or rub that makes the next thing happen.
const HAND = 'M8 12V6a1.5 1.5 0 013 0v5V4.500a1.500 1.500 0 013 0V11V6a1.500 1.500 0 013 0v8c0 4-2 7-6 7-3 0-4.500-2-6.500-5.500-.8-1.500 1-2.500 2-1.300z';
const POKED = ['giggle', 'jump', 'wobble', 'spin', 'dance'];
const PLAIN = { drag: [{ s: 'circle', x: 50, y: 50, r: 40, fill: '#ff4f6d' }, { s: 'circle', x: 38, y: 36, r: 9, fill: '#ffb3bd' }], tap: [{ s: 'circle', x: 50, y: 50, r: 42, fill: '#8fe0f2' }, { s: 'circle', x: 36, y: 34, r: 9, fill: '#ffffff' }], rub: [{ s: 'path', d: 'M12 58C4 34 30 14 50 20C76 10 98 34 88 58C90 84 60 92 48 82C28 92 10 80 12 58Z', fill: '#8a5a33' }] };
class Hands {
  constructor(stage, sound, still) {
    Object.assign(this, { stage, sound, still, things: [], game: null, grip: null, n: 0 }); stage.hands = this;
    this.g = el('g', {}); stage.world.insertBefore(this.g, stage.fxW);
    const s = stage.svg; s.addEventListener('pointerdown', e => this.down(e)); s.addEventListener('pointermove', e => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, e => this.up(e, n === 'pointercancel'));
  }
  at(e, node) { const m = node.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; }
  down(e) {
    const s = this.stage, view = document.body.dataset.view; if (this.grip || this.still() || !['show', 'home', 'fin'].includes(view)) return;
    const node = e.target.closest('.thing'), t = node && this.game && this.things[+node.dataset.i], who = e.target.closest('.puppet'), p = who && s.cast.get(who.dataset.id);
    if (t && !t.done) { const q = this.at(e, this.g); this.game.idle = 0; if (this.game.how === 'tap') return this.finish(t); this.grip = { id: e.pointerId, t, dx: t.x - q.x, dy: t.y - q.y, x: q.x, y: q.y }; this.g.appendChild(t.g); }
    else if (p) { const q = this.at(e, s.world); this.grip = { id: e.pointerId, p, dx: p.x - q.x, dy: p.y - q.y, x: e.clientX, y: e.clientY, view }; }
    else if (view === 'show') { const q = this.at(e, s.fxG); this.sparkle(q.x, q.y, s.fxG); if (s.board && s.boardG.contains(e.target)) { s.board.v += 2.2; this.sound.play('boing', .3); } else this.sound.play('pop', .35); }
    if (this.grip) try { s.svg.setPointerCapture(e.pointerId); } catch (x) {}
  }
  move(e) {
    const k = this.grip; if (!k || k.id !== e.pointerId || this.still()) return;
    if (k.t) {
      const q = this.at(e, this.g), t = k.t; if (t.done) return; this.game.idle = 0;
      if (this.game.how === 'rub') { t.rub += Math.hypot(q.x - k.x, q.y - k.y); k.x = q.x; k.y = q.y; if (t.rub > 620) this.finish(t); return; }
      t.x = q.x + k.dx; t.y = q.y + k.dy; if (this.over(t)) this.finish(t); return;
    }
    const p = k.p; if (!k.up && Math.hypot(e.clientX - k.x, e.clientY - k.y) < 14) return; if (this.stage.ride || p.g.isConnected === false) return;
    if (!k.up) { k.up = true; p.action = null; p.mood = 'surprised'; this.stage.castG.appendChild(p.g); this.sound.play('whoosh', .3); }
    const s = this.stage, q = this.at(e, s.world); p.carry = { x: clamp(q.x + k.dx, -s.W / 2 + 60, s.W / 2 - 60), y: clamp(q.y + k.dy, s.top + 230, p.ty) };
  }
  up(e, lost) {
    const k = this.grip; if (!k || k.id !== e.pointerId) return; this.grip = null; if (k.t) return;
    const p = k.p; if (p.carry) { p.carry = null; p.drop = 1; p.mood = 'excited'; return; } // she stays where she was put until the next scene
    if (lost || k.view !== 'show' || this.still()) return; this.sound.play('boing', .5); if (!p.busy()) p.act(POKED[this.n++ % POKED.length]);
  }
  sparkle(x, y, into) { const s = this.stage, r = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < (s.calm ? 3 : 8); i++) { const a = i * .785 + r(-.2, .2), v = r(130, 260); s.bits.push({ kind: 'fx', n: el('path', { d: 'M0 -13L4 -4L13 0L4 4L0 13L-4 4L-13 0L-4 -4Z', fill: ['#ffd43b', '#fff', '#ff7fab'][i % 3] }, into), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, s0: 1.2, s1: .3, t: 0, life: .7 }); } }
  // Lay out the things and wait until every one is done. Nobody can get it wrong or get stuck: a hand shows how, and after a while the robots finish it.
  play(b, to) {
    this.clear(); const s = this.stage, n = b.count, size = s.wide ? 1.45 : 1.6, gap = Math.min(210, (s.W - 90) / n), y = s.wide ? 205 : Math.max(s.top + 260, 120);
    this.things = Array.from({ length: n }, (_, i) => {
      const g = el('g', { class: 'thing', 'data-i': i }, this.g), art = el('g', { transform: 'translate(-50 -50)' }, g); el('circle', { cx: 50, cy: 50, r: 62, fill: '#fff', class: 'halo' }, art);
      const x = (i - (n - 1) / 2) * gap, t = { g, art, x, y: y + (i % 2 ? 26 : -8), k: 0, v: 0, wait: .12 * i, rub: 0, i, size }; t.hx = t.x; t.hy = t.y; t.pic = new Picture({ parts: b.thing || PLAIN[b.how] }, art); g.setAttribute('transform', 'scale(0)'); return t; });
    this.guide = el('g', { 'pointer-events': 'none', opacity: 0 }, this.g); el('path', { d: HAND, fill: '#fff', stroke: INK, 'stroke-width': 1.4, 'stroke-linejoin': 'round', transform: 'scale(4.2) translate(-9 -3)' }, this.guide);
    return new Promise(r => { this.game = { how: b.how, b, to, idle: 0, t: 0, left: n, r }; });
  }
  over(t) { const p = this.game.to; if (!p) return false; const h = p.spec.h * p.size * p.spec.scale; return Math.abs(t.x - p.x) < Math.max(100, p.spec.w * p.size * .6) && t.y > p.y - h - 50; }
  finish(t) {
    const m = this.game; if (!m || t.done) return; t.done = true; t.g.classList.add('done'); if (this.grip && this.grip.t === t) this.grip = null; m.left--; m.idle = Math.min(m.idle, 14);
    const step = m.b.count - m.left, f = 523 * 2 ** ([0, 4, 7, 12, 16][step - 1] / 12); this.sound.tone(f, f, .35, 'triangle', .16); this.sound.play(m.how === 'tap' ? 'pop' : 'sparkle', .5); this.sparkle(t.x, t.y, this.stage.fxW);
    if (m.b.into && m.how !== 'drag') { t.pic.g.remove(); t.pic = new Picture({ parts: m.b.into }, t.art); t.k = .6; t.v = 6; } else t.gone = true;
    if (m.to && !m.to.carry) { m.to.mood = 'excited'; m.to.act(m.b.act || (m.how === 'drag' ? 'jump' : 'giggle')); }
    if (!m.left) { m.over = true; m.r(); }
  }
  update(dt) {
    for (const t of this.things) {
      if ((t.wait -= dt) > 0) continue; t.pic.update(dt); const held = this.grip && this.grip.t === t, to = t.gone ? 0 : held ? 1.15 : 1, how = this.game && this.game.how;
      t.v += ((to - t.k) * 150 - t.v * 15) * dt; t.k = Math.max(0, t.k + t.v * dt); if (t.gone && t.k < .04) { t.g.style.display = 'none'; continue; }
      if (!held && !t.done && how === 'drag') { t.x = lerp(t.x, t.hx, 1 - Math.exp(-7 * dt)); t.y = lerp(t.y, t.hy, 1 - Math.exp(-7 * dt)); }
      const bob = held || t.done ? 0 : Math.sin(this.stage.t * 2.4 + t.i * 1.7) * 9, shrink = how === 'rub' && !t.done ? 1 - .35 * Math.min(1, t.rub / 620) : 1;
      t.g.setAttribute('transform', `translate(${t.x.toFixed(1)} ${(t.y + bob).toFixed(1)}) rotate(${(held && how === 'rub' ? Math.sin(this.stage.t * 40) * 5 : 0).toFixed(1)}) scale(${(t.size * t.k * shrink).toFixed(3)})`);
    }
    const m = this.game; if (!m || m.over) { if (this.guide) this.guide.setAttribute('opacity', 0); return; }
    m.t += dt; m.idle += this.grip && this.grip.t ? 0 : dt; const next = this.things.find(t => !t.done), cyc = (m.idle - 4) % 2.6, on = m.idle > 4 && next && cyc < 2.1;
    if (on) { // the hand shows how
      const u = clamp((cyc - .3) / 1.3, 0, 1), e = u * u * (3 - 2 * u), p = m.to; let x = next.x, y = next.y;
      if (m.how === 'drag' && p) { x = lerp(x, p.x, e); y = lerp(y, p.y - p.spec.h * p.size * .5, e); } else if (m.how === 'rub') x += Math.sin(cyc * 9) * 46; else y += Math.abs(Math.sin(cyc * 4)) * -26;
      this.guide.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); this.g.appendChild(this.guide);
    }
    this.guide.setAttribute('opacity', on ? 1 : 0);
    if (m.idle > 22) { if (next) this.finish(next); m.idle = 21; }
  }
  // Out of the way: skipped, left, or finished.
  clear() { const m = this.game; this.game = null; if (this.grip && this.grip.t) this.grip = null; for (const t of this.things) t.g.remove(); this.things = []; if (this.guide) { this.guide.remove(); this.guide = null; } if (m) m.r(); }
}
