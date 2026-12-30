// Wunderbots puppets: every character is a rig of springs, so any script can act them live.
const NS = 'http://www.w3.org/2000/svg';
const INK = '#241a3b';
function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
function mix(hex, to, k) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], k)).toString(16).padStart(2, '0')).join('');
}

// Body outlines. Base sits at y=0 and the shape grows upward to -h.
const SHAPES = {
  star(w, h) {
    let d = ''; const cy = -h * .47;
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .66 : 1;
      d += (i ? 'L' : 'M') + (Math.cos(a) * r * w * .5).toFixed(1) + ' ' + (cy + Math.sin(a) * r * h * .5).toFixed(1);
    }
    return d + 'Z';
  },
  box: (w, h) => `M${-w * .44} ${-h}L${w * .47} ${-h * .96}L${w * .5} 0L${-w * .5} 0Z`,
  seed: (w, h) => `M0 ${-h}C${w * .34} ${-h * .92} ${w * .5} ${-h * .55} ${w * .5} ${-h * .36}C${w * .5} ${-h * .06} ${w * .25} 0 0 0C${-w * .25} 0 ${-w * .5} ${-h * .06} ${-w * .5} ${-h * .36}C${-w * .5} ${-h * .55} ${-w * .34} ${-h * .92} 0 ${-h}Z`,
  round: (w, h) => `M0 ${-h}C${w * .28} ${-h} ${w * .5} ${-h * .78} ${w * .5} ${-h * .5}C${w * .5} ${-h * .22} ${w * .28} 0 0 0C${-w * .28} 0 ${-w * .5} ${-h * .22} ${-w * .5} ${-h * .5}C${-w * .5} ${-h * .78} ${-w * .28} ${-h} 0 ${-h}Z`,
  tall: (w, h) => `M${-w * .42} ${-h * .8}C${-w * .42} ${-h * 1.06} ${w * .42} ${-h * 1.06} ${w * .42} ${-h * .8}L${w * .46} ${-h * .08}Q${w * .46} 0 ${w * .36} 0L${-w * .36} 0Q${-w * .46} 0 ${-w * .46} ${-h * .08}Z`,
  square: (w, h) => `M${-w * .46} ${-h}L${w * .46} ${-h}L${w * .46} 0L${-w * .46} 0Z`,
  drop: (w, h) => `M0 ${-h}C${w * .12} ${-h * .74} ${w * .5} ${-h * .56} ${w * .5} ${-h * .3}C${w * .5} ${-h * .08} ${w * .26} 0 0 0C${-w * .26} 0 ${-w * .5} ${-h * .08} ${-w * .5} ${-h * .3}C${-w * .5} ${-h * .56} ${-w * .12} ${-h * .74} 0 ${-h}Z`,
  cloud: (w, h) => `M${-w * .4} 0C${-w * .66} 0 ${-w * .64} ${-h * .44} ${-w * .4} ${-h * .46}C${-w * .46} ${-h * .84} ${-w * .12} ${-h * .98} ${-w * .02} ${-h * .8}C${w * .1} ${-h * 1.08} ${w * .46} ${-h * .92} ${w * .38} ${-h * .5}C${w * .64} ${-h * .46} ${w * .64} 0 ${w * .4} 0Z`,
  mountain: (w, h) => `M${-w * .56} 0L${-w * .2} ${-h * .94}L${-w * .06} ${-h * .84}L${w * .06} ${-h * .96}L${w * .2} ${-h * .88}L${w * .56} 0Z`,
};
const FACE_Y = { star: .52, box: .6, seed: .42, round: .55, tall: .7, square: .62, drop: .36, cloud: .42, mountain: .46 };

const MOODS = {
  happy:      { rest: .42, smile: .9, brow: 0, tilt: 0, open: 1, lh: [-34, 34], rh: [34, 34], sway: 1, speed: 1 },
  excited:    { rest: .8, smile: 1.2, brow: 10, tilt: 0, open: 1.14, lh: [-44, -50], rh: [44, -50], sway: 1.8, speed: 1.9 },
  thinking:   { smile: .1, brow: 5, tilt: -.35, open: .82, lh: [-30, 34], rh: [-24, -22], sway: .6, speed: .6, look: [.5, -.8] },
  surprised:  { smile: .1, brow: 16, tilt: 0, open: 1.3, lh: [-56, -14], rh: [56, -14], sway: .4, speed: 1.4, round: 1 },
  explaining: { rest: .25, smile: .7, brow: 5, tilt: .1, open: 1, lh: [-34, 28], rh: [58, -26], sway: 1, speed: 1 },
  silly:      { rest: .6, smile: 1.2, brow: 8, tilt: .6, open: 1.1, lh: [-54, -20], rh: [40, 20], sway: 2, speed: 1.6, wonk: 1 },
  shy:        { smile: .45, brow: 4, tilt: -.15, open: .8, lh: [16, 14], rh: [-16, 14], sway: .5, speed: .8, look: [-.4, .6] },
  worried:    { rest: .12, smile: -.7, brow: 9, tilt: .7, open: 1.08, lh: [14, -8], rh: [-14, -8], sway: .7, speed: 2.4 },
  proud:      { smile: 1.05, brow: 3, tilt: -.2, open: .78, lh: [10, 26], rh: [-10, 26], sway: .5, speed: .8 },
  grumpy:     { smile: -.5, brow: -5, tilt: -.8, open: .7, lh: [16, 10], rh: [-16, 10], sway: .3, speed: .7 },
};
const ACT_TIME = { jump: 1.1, spin: 1.1, wave: 1.8, point: 2.4, shake: 1, dance: 3.2, fall: 1.9, flip: 1, nod: 1, shrug: 1.4, clap: 1.4, hide: 2, grow: 1.8, wobble: 1.5,
  pounce: 2.4, run: 2.6, hop: 2.4, crawl: 3, sneak: 3, dig: 2.8, swim: 3.2, fly: 3.2, climb: 2.8, roll: 2.2, stretch: 2, sleep: 3, eat: 2.2, stomp: 1.8, push: 2.2, throw: 1.3, blow: 1.6, look: 2.4 };
// Small reactions the director gives to listeners. The writer never asks for these.
const REACT_TIME = { giggle: 1.1, flinch: .7, gasp: .8, lean: 1.3 };
// Acts that carry a character across the stage, so the camera should stay wide.
const ROAMING = ['pounce', 'run', 'hop', 'crawl', 'sneak', 'swim', 'fly', 'climb', 'roll'];

const HATS = {
  chef: g => { el('path', { d: 'M-34 0L-30 -34C-62 -40 -54 -84 -24 -74C-14 -98 22 -98 28 -74C58 -82 62 -40 32 -34L34 0Z', fill: '#fffdf5', stroke: '#d9d3e6', 'stroke-width': 4 }, g); },
  hardhat: g => { el('path', { d: 'M-48 0C-46 -56 46 -56 48 0Z', fill: '#ffc21a' }, g); el('rect', { x: -62, y: -7, width: 124, height: 13, rx: 6, fill: '#f09a00' }, g); el('rect', { x: -9, y: -48, width: 18, height: 46, rx: 8, fill: '#ffe07a' }, g); },
  crown: g => { el('path', { d: 'M-42 4L-48 -44L-22 -20L0 -56L22 -20L48 -44L42 4Z', fill: '#ffc929', stroke: '#e69a00', 'stroke-width': 4, 'stroke-linejoin': 'round' }, g); el('circle', { cy: -10, r: 7, fill: '#ff4f6d' }, g); },
  explorer: g => { el('path', { d: 'M-38 -4C-36 -50 -10 -46 0 -40C10 -46 36 -50 38 -4Z', fill: '#c98b4a' }, g); el('ellipse', { rx: 68, ry: 11, fill: '#a86a2e' }, g); el('rect', { x: -37, y: -17, width: 74, height: 10, fill: '#5c3515' }, g); },
  wizard: g => { el('path', { d: 'M-46 2C-20 -34 -22 -70 14 -108C10 -66 26 -34 46 2Z', fill: '#3f3aa8' }, g); el('ellipse', { rx: 64, ry: 11, fill: '#2d2882' }, g); el('circle', { cx: 0, cy: -36, r: 6, fill: '#ffd84a' }, g); el('circle', { cx: 9, cy: -68, r: 4, fill: '#ffd84a' }, g); },
  pilot: g => { el('path', { d: 'M-46 6C-52 -52 52 -52 46 6Z', fill: '#8a4b25' }, g); for (const x of [-20, 20]) { el('circle', { cx: x, cy: -20, r: 17, fill: '#bfeaf5', stroke: '#33283f', 'stroke-width': 6 }, g); } },
  flower: g => { for (let i = 0; i < 6; i++) el('ellipse', { cx: 0, cy: -20, rx: 10, ry: 16, fill: '#ff7fab', transform: `translate(0 -18) rotate(${i * 60})` }, g); el('circle', { cy: -18, r: 10, fill: '#ffd84a' }, g); },
  antenna: g => { el('path', { d: 'M0 0Q-8 -26 0 -46', fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }, g); el('circle', { cy: -52, r: 12, fill: '#ff4f6d' }, g); },
  none: () => {},
};

const BOTS = {
  nova: { id: 'nova', name: 'Nova', shape: 'star', w: 236, h: 236, leg: 58, color: '#8245e6', accent: '#ffd43b', scale: 1, eye: 21, gap: 28, top: 'nova' },
  bolt: { id: 'bolt', name: 'Bolt', shape: 'box', w: 164, h: 166, leg: 50, color: '#1f78f0', accent: '#ffe14d', scale: 1, eye: 23, gap: 33, top: 'bolt' },
  pip:  { id: 'pip', name: 'Pip', shape: 'seed', w: 132, h: 142, leg: 32, color: '#25ad55', accent: '#ff9dc4', scale: 1, eye: 22, gap: 26, top: 'pip' },
};

class Puppet {
  constructor(spec, layer) {
    Object.assign(this, { x: 0, y: 0, tx: 0, ty: 0, size: 1, tsize: 1, facing: 0, look: [0, 0], mood: 'happy', talk: 0, viseme: 0, action: null, seed: Math.random() * 9, clock: 0, blink: 2, noLegs: false }, { spec });
    this.id = spec.id; this.name = spec.name;
    this.s = {}; this.v = {};
    this.build(layer);
  }
  // critically-ish damped spring on a named channel
  sp(k, target, dt, stiff = 130, damp = 15) {
    if (this.s[k] === undefined) { this.s[k] = target; this.v[k] = 0; }
    this.v[k] += ((target - this.s[k]) * stiff - this.v[k] * damp) * dt;
    this.s[k] += this.v[k] * dt;
    return this.s[k];
  }
  // A guest drawn part by part by the writer. The engine adds the living face, and works its arms, legs and jaw.
  buildDrawn(layer) {
    const c = this.spec, k = c.look, g = this.g = el('g', { class: 'puppet', 'data-id': c.id }, layer);
    this.shadow = el('ellipse', { rx: 90, ry: 13, fill: '#1a0f38', opacity: .22 }, g);
    this.clip = el('g', {}, g); this.air = el('g', {}, this.clip); this.legs = []; this.hands = []; this.armBack = [];
    const b = this.body = el('g', {}, this.air), art = el('g', {}, b), low = el('g', {}, art);
    const draw = (parts, into) => { const p = new Picture({ parts }, into); this.art.push(p); return p; };
    this.art = []; draw(k.back, low); draw(k.body, low);
    this.headG = el('g', {}, art); draw(k.head, this.headG);
    this.faceG = el('g', {}, el('g', { transform: `translate(${k.face.x} ${k.face.y}) scale(${(k.face.r / c.eye).toFixed(3)})` }, this.headG));
    this.buildFace(); draw(k.front, this.headG);
    if (k.face.mouth === false) this.mouthG.style.display = 'none';
    this.limbs = this.art.flatMap(p => p.limbs);
    // stand it on the floor at a size that fits beside the robots, however it was drawn
    let x = 0, y = 0, w = 300, h = 300; try { const o = art.getBBox(); if (o.width > 20 && o.height > 20) ({ x, y, width: w, height: h } = o); } catch (e) {}
    const f = clamp(Math.min(300 / h, 320 / w), .5, 1.8); c.w = w * f; c.h = h * f; this.neck = [k.face.x, k.face.y + k.face.r * 2.2];
    art.setAttribute('transform', `scale(${f.toFixed(3)}) translate(${(-x - w / 2).toFixed(1)} ${(-y - h).toFixed(1)})`);
    this.topG = null;
  }
  build(layer) {
    if (this.spec.look) return this.buildDrawn(layer);
    const c = this.spec, dark = mix(c.color, '#1a0f38', .32), light = mix(c.color, '#ffffff', .35);
    const g = this.g = el('g', { class: 'puppet', 'data-id': c.id }, layer);
    this.shadow = el('ellipse', { rx: c.w * .5, ry: 13, fill: '#1a0f38', opacity: .22 }, g);
    this.clip = el('g', {}, g); this.air = el('g', {}, this.clip);
    const footC = c.id === 'pip' ? c.accent : c.id === 'guest' ? mix(c.accent, '#1a0f38', .15) : dark;
    this.legs = [-1, 1].map(() => ({ p: el('path', { fill: 'none', stroke: dark, 'stroke-width': 13, 'stroke-linecap': 'round' }, this.air), f: el('path', { d: 'M-15 4C-17 -12 -4 -16 5 -13C18 -12 25 -4 24 4Z', fill: footC }, this.air) }));
    const b = this.body = el('g', {}, this.air);
    this.armBack = [0, 1].map(() => el('path', { fill: 'none', stroke: dark, 'stroke-width': 13, 'stroke-linecap': 'round' }, b));
    this.topG = el('g', {}, b);
    this.buildTop();
    const d = SHAPES[c.shape](c.w, c.h), fat = c.shape === 'star' ? 34 : c.shape === 'cloud' ? 6 : 24;
    const id = 'cl' + Math.random().toString(36).slice(2);
    const cp = el('clipPath', { id }, b); el('path', { d }, cp);
    el('path', { d, fill: c.color, stroke: c.color, 'stroke-width': fat, 'stroke-linejoin': 'round' }, b);
    const inner = el('g', { 'clip-path': `url(#${id})` }, b);
    el('ellipse', { cx: -c.w * .2, cy: -c.h * .8, rx: c.w * .5, ry: c.h * .36, fill: light, opacity: .38 }, inner);
    el('path', { d: `M${-c.w} 0L${c.w} 0L${c.w} ${-c.h * .5}Q${c.w * .3} ${-c.h * .04} ${-c.w} ${-c.h * .12}Z`, fill: dark, opacity: .34 }, inner);
    if (c.id === 'bolt') { // chest plate with rivets
      el('rect', { x: -52, y: -38, width: 104, height: 26, rx: 13, fill: c.accent }, b);
      for (const x of [-34, -11, 12, 35]) el('circle', { cx: x, cy: -25, r: 5.5, fill: '#e2a500' }, b);
    }
    if (c.id === 'nova') { for (const [x, y, r] of [[-46, -52, 7], [48, -58, 5], [36, -40, 7]]) el('circle', { cx: x, cy: y, r, fill: c.accent }, b); }
    if (c.id === 'guest') for (const [x, y, r] of [[-.3, .2, 9], [.3, .26, 7], [.1, .12, 6]]) el('circle', { cx: x * c.w, cy: -y * c.h, r, fill: c.accent, opacity: .75 }, inner);
    this.faceG = el('g', {}, b);
    this.buildFace();
    this.hands = [0, 1].map(() => { const h = el('g', {}, b); el('circle', { r: 15, fill: c.id === 'guest' ? light : c.accent }, h); el('circle', { cx: 11, cy: -9, r: 7, fill: c.id === 'guest' ? light : c.accent }, h); return h; });
  }
  buildTop() {
    const c = this.spec, g = this.topG;
    this.topY = -c.h - (c.shape === 'star' ? 6 : 8);
    if (c.top === 'nova') { // comet-tail antennae
      for (const s of [-1, 1]) { el('path', { d: `M${s * 6} 20Q${s * 10} -20 ${s * 36} -34`, fill: 'none', stroke: mix(c.color, '#1a0f38', .32), 'stroke-width': 8, 'stroke-linecap': 'round' }, g); el('circle', { cx: s * 38, cy: -36, r: 13, fill: c.accent }, g); el('circle', { cx: s * 38 - 4, cy: -40, r: 4, fill: '#fff' }, g); }
    } else if (c.top === 'bolt') {
      el('path', { d: 'M14 -92L-30 -34L-6 -34L-18 8L30 -50L6 -50Z', fill: c.accent, stroke: '#f0a800', 'stroke-width': 6, 'stroke-linejoin': 'round' }, g);
    } else if (c.top === 'pip') {
      el('path', { d: 'M0 14Q-4 -14 0 -36', fill: 'none', stroke: '#15803d', 'stroke-width': 8, 'stroke-linecap': 'round' }, g);
      this.leaves = [-1, 1].map(s => { const l = el('g', { transform: 'translate(0 -34)' }, g); el('path', { d: `M0 0C${s * 10} -34 ${s * 46} -40 ${s * 62} -24C${s * 48} -2 ${s * 22} 8 0 0Z`, fill: s < 0 ? '#5fdc7c' : '#3fcb68' }, l); el('path', { d: `M${s * 6} -4Q${s * 26} -18 ${s * 46} -20`, fill: 'none', stroke: '#1d9147', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, l); return l; });
    } else (HATS[c.hat] || HATS.none)(g);
    if (c.shape === 'cloud') this.topY = -c.h * .92;
    if (c.shape === 'mountain') this.topY = -c.h * .92;
  }
  buildFace() {
    const c = this.spec, f = this.faceG, r = c.eye;
    if (c.shape === 'mountain' || c.id !== 'bolt') for (const s of [-1, 1]) el('ellipse', { cx: s * (c.gap + r * 1.15), cy: r * 1.2, rx: 13, ry: 8, fill: c.id === 'pip' ? '#ffb0cf' : '#ff6f91', opacity: c.id === 'pip' ? .95 : .62 }, f);
    this.eyes = [-1, 1].map((s, i) => {
      const k = c.id === 'bolt' && i ? 1.22 : 1;
      const g = el('g', {}, f), w = el('ellipse', { rx: r * k, ry: r * 1.12 * k, fill: '#fff' }, g), p = el('g', {}, g);
      el('circle', { r: r * .56 * k, fill: INK }, p); el('circle', { cx: r * .2, cy: -r * .22, r: r * .19 * k, fill: '#fff' }, p);
      const br = el('path', { d: `M${-r * .62} 0Q0 ${-r * .62} ${r * .62} 0`, fill: 'none', stroke: INK, 'stroke-width': 6.5, 'stroke-linecap': 'round' }, f);
      if (c.lashes) for (const a of [-1, 0, 1]) el('path', { d: `M${a * r * .55} ${-r * 1.02}l${a * 6} -10`, stroke: INK, 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g);
      const lid = el('path', { d: `M${-r * .8} 0Q0 ${r * .75} ${r * .8} 0`, fill: 'none', stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round', transform: `translate(${s * c.gap} 0)`, visibility: 'hidden' }, f);
      return { g, w, p, br, s, k, lid };
    });
    if (c.wears === 'glasses') { for (const e of this.eyes) el('circle', { cx: e.s * c.gap, r: r * 1.36, fill: 'none', stroke: INK, 'stroke-width': 6 }, f); }
    const id = 'mo' + Math.random().toString(36).slice(2), cp = el('clipPath', { id }, f);
    this.mouthClip = el('path', {}, cp);
    const mg = this.mouthG = el('g', {}, f);
    this.mouth = el('path', { fill: '#5a1230', stroke: INK, 'stroke-width': 5.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, mg);
    const inM = el('g', { 'clip-path': `url(#${id})` }, mg);
    this.tongue = el('ellipse', { rx: 20, ry: 14, fill: '#ff6b8b' }, inM);
    this.teeth = el('path', { fill: '#fff', d: c.id === 'bolt' ? 'M-20 -8h15v17h-15zM3 -8h15v14h-15z' : 'M-40 -14h80v18h-80z' }, inM);
    if (c.wears === 'mustache') this.stache = el('path', { d: 'M0 0C-8 -12 -26 -12 -30 4C-40 6 -46 0 -48 -8C-54 18 -16 20 0 8C16 20 54 18 48 -8C46 0 40 6 30 4C26 -12 8 -12 0 0Z', fill: c.wearsColor || '#4b2c1a' }, f);
    if (c.wears === 'bowtie' && !c.look) { const y = c.h * (FACE_Y[c.shape] || .5) - 22; el('path', { d: `M0 ${y}l-34 -16v32zM0 ${y}l34 -16v32z`, fill: '#ff4f6d', stroke: '#c92347', 'stroke-width': 4, 'stroke-linejoin': 'round' }, f); }
  }
  act(name, way) {
    const dur = ACT_TIME[name] || REACT_TIME[name]; if (!dur) return;
    const half = this.room || 500, dir = way || (this.x > 0 ? -1 : 1); // roam towards the middle, where there is space
    this.action = { name, t: 0, dur, dir, far: clamp(half * .5, 150, 300), n: 0 };
  }
  // how much longer the current action needs to land
  busy() { const a = this.action; return a && ACT_TIME[a.name] ? a.dur - a.t : 0; }
  puff(kind, every) { const a = this.action, k = Math.floor(a.t / every); if (k !== a.n) { a.n = k; if (this.emit) this.emit(kind, this); } }
  walking() { return Math.abs(this.tx - this.x) > 4; }
  update(dt, t) {
    const c = this.spec, m = MOODS[this.mood] || MOODS.happy;
    this.clock += dt * m.speed; const T = this.clock + this.seed;
    // travel across the stage
    const dx = this.tx - this.x, top = this.hurry ? 900 : 520, vx = clamp(dx * 4, -top, top), walk = Math.abs(dx) > 4; if (!walk) this.hurry = false;
    this.x = walk ? this.x + vx * dt : this.tx;
    if (this.carry) { this.lean = clamp((this.carry.x - this.x) * .5, -28, 28); this.x = this.tx = this.carry.x; this.y = this.carry.y; } // in her hand
    else if (this.drop) { this.drop += 3400 * dt; this.y += this.drop * dt; if (this.y >= this.ty) { this.y = this.ty; this.drop = 0; this.v.sq = -5; if (this.emit) this.emit('dust', this); if (this.onland) this.onland(); } }
    else this.y = lerp(this.y, this.ty, 1 - Math.exp(-6 * dt));
    this.grown = (this.grown || 0) + ((this.tsize - this.size) * 60 - (this.grown || 0) * 13) * dt; this.size += this.grown * dt;
    let step = walk ? Math.sin(t * 17) : 0;

    let lift = walk ? Math.abs(step) * 14 : 0, rot = Math.sin(T * 1.7) * 1.6 * m.sway + (walk ? clamp(vx / 60, -8, 8) : 0), flipX = 1, squash = Math.sin(T * 3.4) * .012 * m.sway, grow = 1, jx = 0, roam = 0, chew = 0, stiff = 0, stepping = walk; this.asleep = false;
    let lh = [m.lh[0], m.lh[1] + Math.sin(T * 2.6) * 5 * m.sway], rh = [m.rh[0], m.rh[1] + Math.cos(T * 2.6) * 5 * m.sway];
    if (c.float) lift += 46 + Math.sin(T * 1.9) * 12;
    if (this.talk) { // speaking gestures
      const b = Math.sin(t * 7.3 + this.seed) * this.talk; lift += Math.max(0, b) * 7; squash += b * .022;
      rh = [rh[0] + Math.sin(t * 4.1) * 13, rh[1] - 14 + Math.sin(t * 5.3) * 15]; lh = [lh[0] + Math.sin(t * 3.7) * 9, lh[1] + Math.cos(t * 4.7) * 12];
    }
    if (this.hear) { const e = this.hear, side = this.look[0] || 0; rot += side * 8 * e + Math.sin(t * 6 + this.seed) * 2 * e; squash += e * .1; grow += e * .06; lh = [lh[0], lh[1] - 26 * e]; rh = [rh[0], rh[1] - 26 * e]; } // all ears
    if (this.carry) { rot = this.lean + Math.sin(t * 9) * 5; squash = .1; lh = [-52, -52 + Math.sin(t * 17) * 14]; rh = [52, -52 - Math.sin(t * 17) * 14]; step = Math.sin(t * 19); stepping = true; }
    if (this.dangle) { lift = 0; squash = .05; rot = Math.sin(t * 5.1 + this.seed) * 6; lh = [-16, -84 + Math.sin(t * 9) * 6]; rh = [16, -84 - Math.sin(t * 9) * 6]; step = Math.sin(t * 13); stepping = true; } // holding on for dear life
    const a = this.action;
    if (a) {
      a.t += dt; const u = a.t / a.dur, S = Math.sin, P = Math.PI;
      if (u >= 1) this.action = null;
      else switch (a.name) {
        case 'jump': { const h = (u * 2) % 1; lift += S(P * h) * 105; squash += h < .12 || h > .9 ? -.16 : .07; lh = [-48, -66]; rh = [48, -66]; break; }
        case 'spin': flipX = Math.cos(u * P * 4); lift += S(P * u) * 40; lh = [-60, -10]; rh = [60, -10]; break;
        case 'wave': rh = [46 + S(a.t * 14) * 20, -84]; rot += S(a.t * 7) * 3; break;
        case 'point': rh = [(this.pointDir || 1) > 0 ? 88 : -20, -78]; if ((this.pointDir || 1) < 0) { rh = [34, 30]; lh = [-88, -78]; } break;
        case 'shake': jx = S(a.t * 62) * 8 * (1 - u); break;
        case 'dance': { const q = a.t * 7.4; rot += S(q) * 13; lift += Math.abs(S(q)) * 28; lh = [-48, -34 - S(q) * 52]; rh = [48, -34 + S(q) * 52]; break; }
        case 'fall': { const k = u < .22 ? u / .22 : u > .74 ? (1 - u) / .26 : 1; rot += 88 * k * k; lift += u < .22 ? S(P * u / .22) * 34 : 0; lh = [-60, -50]; rh = [60, -50]; break; }
        case 'flip': rot += 360 * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2); lift += S(P * u) * 150; break;
        case 'nod': squash += -Math.abs(S(u * P * 3)) * .09; break;
        case 'shrug': lh = [-66, -26]; rh = [66, -26]; lift += S(P * u) * 9; rot += S(P * u) * 6; break;
        case 'clap': { const k = Math.abs(S(a.t * 15)) * 26, off = c.w * .5; lh = [off - 12 - k, -4]; rh = [-off + 12 + k, -4]; break; }
        case 'hide': squash += -.45 * S(P * clamp(u * 1.6, 0, 1) * (u < .625 ? 1 : 1)) - (u > .3 && u < .6 ? .05 : 0); lh = [30, -30]; rh = [-30, -30]; break;
        case 'grow': grow += .32 * S(P * u); lh = [-60, -40]; rh = [60, -40]; break;
        case 'wobble': rot += S(a.t * 13) * 15 * (1 - u); break;
        // Real doing: these move the character about the stage. d is the way it heads, F how far.
        case 'pounce': { const d = a.dir, F = a.far;
          if (u < .34) { squash -= .24 * Math.min(1, u * 8); jx = u > .12 ? S(a.t * 34) * 5 : 0; rot += d * 7; lh = [-20, 24]; rh = [20, 24]; roam = -d * 16; } // crouch and wiggle
          else if (u < .6) { const q = (u - .34) / .26; roam = d * F * q; lift += S(P * q) * 170; rot += d * lerp(-24, 34, q); squash += .16; lh = [d * 66, -44]; rh = [d * 66, -24]; stiff = 1; }
          else if (u < .76) { roam = d * F; squash -= .22 * (1 - (u - .6) / .16); lh = [-40, 26]; rh = [40, 26]; if (!a.hit) { a.hit = 1; if (this.emit) this.emit('dust', this); } }
          else { const q = (u - .76) / .24; roam = d * F * (1 - q); lift += Math.abs(S(P * 2 * q)) * 34; } break; }
        case 'run': { const w = u * P * 2; roam = a.dir * a.far * S(w); const v = Math.cos(w) * a.dir; rot += clamp(v * 22, -16, 16); step = S(a.t * 24); stepping = true; lift += Math.abs(step) * 18; lh = [-26 + step * 34, 4]; rh = [26 + step * 34, 4]; this.puff('dust', .32); break; }
        case 'hop': { const q = (a.t / .6) % 1, w = S(P * u); roam = a.dir * a.far * .6 * w; lift += S(P * q) * 74; squash += q < .16 || q > .86 ? -.15 : .06; lh = [-30, -34]; rh = [30, -34]; break; }
        case 'crawl': { const q = a.t * 5.2; roam = a.dir * a.far * .7 * S(P * u); squash += -.3 + S(q) * .13; rot += a.dir * 9; lh = [-44 + S(q) * 18, 40]; rh = [44 + S(q) * 18, 40]; step = S(q); stepping = true; break; }
        case 'sneak': { const q = a.t * 6; roam = a.dir * a.far * .7 * S(P * u); step = S(q); stepping = true; lift += Math.max(0, S(q)) * 16; squash += -.1 + S(q) * .05; rot += S(q / 2) * 8; lh = [22, -36]; rh = [-22, -36]; break; }
        case 'dig': { const q = a.t * 15, k = S(P * clamp(u * 1.15, 0, 1)); lift -= 66 * k; rot += S(q / 2) * 8; lh = [-18, 30 + S(q) * 34]; rh = [18, 30 - S(q) * 34]; this.dug = k; this.puff('dirt', .09); break; }
        case 'swim': { const k = clamp(S(P * u) * 3, 0, 1), w = u * P * 2; roam = a.dir * a.far * S(w); lift += (92 + S(a.t * 5) * 22) * k; rot += 58 * k * Math.cos(w) * a.dir; lh = [-20 + S(a.t * 9) * 46, -52]; rh = [20 - S(a.t * 9) * 46, -52]; step = S(a.t * 16); stepping = true; this.puff('bubble', .16); break; }
        case 'fly': { const k = clamp(S(P * u) * 2.6, 0, 1), w = u * P * 2; roam = a.dir * a.far * .9 * S(w); lift += (165 + S(w * 2) * 40) * k; rot += Math.cos(w) * a.dir * 18 * k; const f = S(a.t * 21) * 46; lh = [-62, -8 - f]; rh = [62, -8 - f]; break; }
        case 'climb': { const k = u < .78 ? Math.min(1, u / .7) : 1 - ((u - .78) / .22) ** 2, q = a.t * 11; lift += 210 * Math.floor(k * 5 + .5 * (1 + S(q))) / 5.6 * (u < .78 ? 1 : k); rot += u < .78 ? S(q) * 7 : 0; lh = [-22, -62 - S(q) * 30]; rh = [22, -62 + S(q) * 30]; break; }
        case 'roll': { const w = S(P * u) ** 2; roam = a.dir * a.far * w; rot += a.dir * 360 * w; squash -= .1; lh = [16, 0]; rh = [-16, 0]; stiff = 2; this.puff('dust', .4); break; }
        case 'stretch': { const k = S(P * u) ** .6; squash += .3 * k; lh = [-30, -84 * k]; rh = [30, -84 * k]; rot += S(a.t * 5) * 3; break; }
        case 'sleep': { const k = clamp(S(P * u) * 4, 0, 1); rot += 15 * k; squash += (-.1 + S(a.t * 2.6) * .05) * k; lh = [20, 12]; rh = [-20, 12]; this.asleep = k > .5; this.puff('zzz', .7); break; }
        case 'eat': lh = [30, -20 + S(a.t * 16) * 8]; rh = [-30, -20 - S(a.t * 16) * 8]; chew = Math.abs(S(a.t * 11)); squash += S(a.t * 22) * .02; this.puff('crumb', .15); break;
        case 'stomp': { const q = S(a.t * 14); rot += q * 9; step = q; lift += Math.abs(q) * 24; squash -= Math.abs(q) < .3 ? .1 : 0; lh = [-40, 6]; rh = [40, 6]; this.puff('dust', .45); break; }
        case 'push': { const d = a.dir, k = clamp(S(P * u) * 3, 0, 1); roam = d * 70 * u * k; rot += d * 20 * k; jx = S(a.t * 40) * 2.5 * k; lh = [d > 0 ? 90 : -60, -6]; rh = [d > 0 ? 60 : -90, -6]; step = S(a.t * 9); stepping = true; break; }
        case 'throw': { const d = a.dir; rot += u < .45 ? -d * 16 * u / .45 : d * 20 * S(P * (u - .45) / .55); const h = u < .45 ? [-d * 40, -70] : [d * 84, -34]; if (d > 0) rh = h; else lh = h; if (u > .45 && !a.hit) { a.hit = 1; if (this.emit) this.emit('ball', this); } break; }
        case 'blow': { const d = a.dir; if (u < .4) { squash += .2 * u / .4; grow += .08 * u / .4; rot -= d * 9 * u / .4; } else { rot += d * 16 * S(P * (u - .4) / .6); squash -= .12 * S(P * (u - .4) / .6); chew = -.9; this.puff('wind', .07); } lh = [-46, 4]; rh = [46, 4]; break; }
        case 'look': { const w = S(a.t * 3.4); roam = w * 34; rot += w * 8; this.gaze = w; rh = [-8, -66]; break; }
        case 'giggle': lift += Math.abs(S(a.t * 19)) * 9 * (1 - u); squash += S(a.t * 38) * .03; rot += S(a.t * 9) * 3; lh = [22, -14]; rh = [-22, -14]; break;
        case 'flinch': { const k = S(P * u); lift += k * 34; squash += .08 * k; jx = -a.dir * 0; lh = [-50, -44]; rh = [50, -44]; break; }
        case 'gasp': squash += .11 * S(P * u); lh = [24, -34]; rh = [-24, -34]; break;
        case 'lean': rot += (this.look[0] || 0) * 9 * S(P * u); squash += .04 * S(P * u); break;
      }
    }
    const turning = a && (a.name === 'flip' || a.name === 'roll');
    rot = this.sp('rot', rot, dt, a && (turning || stiff || a.name === 'fall') ? 900 : 170, turning ? 60 : stiff ? 50 : 16);
    if (!a && Math.abs(this.s.rot) > 300) this.s.rot -= 360 * Math.round(this.s.rot / 360);
    if (a && roam * a.dir < 0) roam *= clamp(((this.room || 500) - Math.abs(this.x)) / a.far - .45, .15, 1); // stay in the picture on the far side
    const go = this.sp('go', roam * this.size, dt, 420, 40);
    const vine = a && a.name === 'climb'; if (vine && !this.vine) { this.vine = el('g', {}); this.g.insertBefore(this.vine, this.g.firstChild); el('path', { d: 'M0 0C-14 -180 14 -320 0 -500S8 -900 0 -1300', fill: 'none', stroke: '#2f8f4a', 'stroke-width': 15, 'stroke-linecap': 'round' }, this.vine); for (let i = 0; i < 9; i++) el('ellipse', { cx: i % 2 ? 26 : -26, cy: -60 - i * 130, rx: 26, ry: 12, fill: '#5fd07c', transform: `rotate(${i % 2 ? -24 : 24} ${i % 2 ? 26 : -26} ${-60 - i * 130})` }, this.vine); this.vineIn = 0; }
    if (this.vine) { this.vineIn = clamp(this.vineIn + (vine && a.t < a.dur - .3 ? dt * 5 : -dt * 4), 0, 1); this.vine.setAttribute('transform', `translate(0 ${(-1300 * (1 - this.vineIn)).toFixed(0)})`); if (!this.vineIn && !vine) { this.vine.remove(); this.vine = null; } }
    if (!a || a.name !== 'dig') this.dug = Math.max(0, (this.dug || 0) - dt * 3);
    if (this.dug > 0 || this.mound) { if (!this.mound) this.mound = el('path', { d: 'M-150 26C-128 -14 -84 -30 -46 -34C-20 -50 26 -48 50 -32C92 -28 130 -10 150 26Z', fill: '#8a5a33' }, this.g); this.mound.setAttribute('transform', `translate(0 6) scale(1 ${Math.max(.001, this.dug * 1.3).toFixed(3)})`); this.clip.setAttribute('clip-path', 'url(#ground)'); if (this.dug <= 0) { this.mound.remove(); this.mound = null; this.clip.removeAttribute('clip-path'); } }
    const sq = this.sp('sq', squash, dt, 260, 14), up = this.sp('up', lift, dt, 420, 38);
    const S0 = c.scale * this.size * grow;
    this.g.setAttribute('transform', `translate(${(this.x + jx + go).toFixed(1)} ${this.y.toFixed(1)}) scale(${S0.toFixed(3)})`);
    this.shadow.setAttribute('opacity', this.noLegs || this.dangle ? 0 : (.24 * (1 - clamp(up / 220, 0, .7)) * (1 - (this.dug || 0))).toFixed(2));
    this.shadow.setAttribute('rx', (c.w * .5 * (1 - clamp(up / 320, 0, .5))).toFixed(1));
    this.air.setAttribute('transform', `translate(0 ${(-up).toFixed(1)}) rotate(${rot.toFixed(1)} 0 ${-c.leg - c.h * (turning ? .5 : 0)}) scale(${flipX.toFixed(3)} 1)`);
    this.body.setAttribute('transform', `translate(0 ${-c.leg + (this.noLegs ? c.leg : 0)}) scale(${(1 - sq * .8).toFixed(3)} ${(1 + sq).toFixed(3)})`);
    // legs
    this.legs.forEach((L, i) => {
      const s = i ? 1 : -1, hx = s * c.w * .17, fx = s * c.w * .2 + (stepping ? step * s * 17 : 0), fy = stepping ? -Math.max(0, step * s) * 15 : up > 30 ? 8 : 0;
      L.p.setAttribute('d', `M${hx} ${-c.leg - 4}Q${hx + s * 7} ${-c.leg * .45} ${fx} ${fy - 6}`);
      L.f.setAttribute('transform', `translate(${fx} ${fy})${s < 0 && !walk ? ' scale(-1 1)' : walk && vx < 0 ? ' scale(-1 1)' : ''}`);
      L.p.style.display = L.f.style.display = this.noLegs ? 'none' : '';
    });
    // arms
    const armSpan = c.shape === 'star' ? .36 : .46, sy = -c.h * (c.shape === 'star' ? .5 : c.shape === 'drop' ? .32 : .42), len = c.id === 'pip' ? .78 : 1;
    if (!c.look) [lh, rh].forEach((h, i) => {
      const s = i ? 1 : -1, x0 = s * c.w * armSpan, hx = x0 + this.sp('hx' + i, h[0] * len, dt), hy = sy + this.sp('hy' + i, h[1] * len, dt);
      this.armBack[i].setAttribute('d', `M${x0} ${sy}Q${((x0 + hx) / 2 + s * 14).toFixed(1)} ${((sy + hy) / 2 + 17).toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`);
      this.hands[i].setAttribute('transform', `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) scale(${-s} 1)`);
    });
    if (c.look) this.poseDrawn(dt, lh, rh, stepping ? step : 0, rot, vx, T); else {
    // topper follows through behind the body
    const lag = this.sp('lag', -rot * .7 - vx * .03 - this.v.up * .012, dt, 90, 6);
    this.topG.setAttribute('transform', `translate(${c.id === 'guest' && c.shape === 'drop' ? 0 : 0} ${this.topY}) rotate(${clamp(lag, -38, 38).toFixed(1)})`);
    if (this.leaves) this.leaves.forEach((l, i) => l.setAttribute('transform', `translate(0 -34) rotate(${((i ? 1 : -1) * (Math.sin(T * 2.1) * 6 + clamp(this.v.up * .05, -26, 26) + (this.mood === 'shy' || this.mood === 'worried' ? 32 : this.mood === 'excited' || this.mood === 'surprised' ? -20 : 0))).toFixed(1)})`));
    }
    // face
    const look = a && a.name === 'look' ? [this.gaze || 0, -.1] : m.look && !this.lookLock ? m.look : this.look, lx = this.sp('lx', look[0], dt, 90, 15), ly = this.sp('ly', look[1], dt, 90, 15);
    const r = c.eye, fy = c.look ? 0 : -c.h * (FACE_Y[c.shape] || .5);
    this.faceG.setAttribute('transform', `translate(${(lx * r * .42).toFixed(1)} ${(fy + ly * 4).toFixed(1)})`);
    this.blink -= dt; if (this.blink < -.13) this.blink = 1.6 + Math.random() * 3.4;
    const shut = this.blink < 0 || this.asleep ? .08 : 1, op = this.sp('op', m.open, dt), bw = this.sp('bw', m.brow, dt), tl = this.sp('tl', m.tilt, dt);
    for (const e of this.eyes) {
      e.lid.setAttribute('visibility', shut < 1 ? 'visible' : 'hidden'); e.g.setAttribute('visibility', shut < 1 ? 'hidden' : 'visible');
      const wonk = m.wonk ? (e.s < 0 ? .72 : 1.2) : 1;
      e.g.setAttribute('transform', `translate(${e.s * c.gap} 0) scale(${wonk.toFixed(2)} ${(op * shut * wonk).toFixed(2)})`);
      e.p.setAttribute('transform', `translate(${(lx * r * .36 + (m.wonk ? -e.s * 5 : 0)).toFixed(1)} ${(ly * r * .4).toFixed(1)})`);
      e.br.setAttribute('transform', `translate(${e.s * c.gap} ${(-r * 1.12 * e.k * op - 9 - bw).toFixed(1)}) rotate(${(e.s * tl * 20).toFixed(1)})`);
    }
    // mouth: viseme 0 closed, positive opens wide, negative makes a round "oo"
    const vis = chew ? chew : this.talk ? this.viseme : m.round ? -.85 : m.rest || 0;
    const o = this.sp('o', Math.abs(vis), dt, 900, 52), rnd = this.sp('rn', vis < 0 ? 1 : 0, dt, 500, 42), sm = this.sp('sm', m.smile * (this.talk ? .6 : 1), dt);
    const w = lerp(c.id === 'pip' ? 17 : 25, 11, rnd), my = r * 1.45, k = sm * 10, dep = o * 38, kb = k * (1 - o * .4);
    const d = `M${-w} ${(my - k * .35).toFixed(1)}Q0 ${(my + k - rnd * o * 14).toFixed(1)} ${w} ${(my - k * .35).toFixed(1)}Q${w * .8} ${(my + k * .5 + dep).toFixed(1)} 0 ${(my + kb * .33 + dep).toFixed(1)}Q${-w * .8} ${(my + k * .5 + dep).toFixed(1)} ${-w} ${(my - k * .35).toFixed(1)}Z`;
    this.mouth.setAttribute('d', d); this.mouthClip.setAttribute('d', d);
    this.tongue.setAttribute('transform', `translate(0 ${(my + k * .6 + dep + 1).toFixed(1)})`);
    this.teeth.setAttribute('transform', `translate(0 ${(my + (c.id === 'bolt' ? k * .3 + 2 : -2)).toFixed(1)})`);
    this.teeth.setAttribute('opacity', o > .22 && rnd < .5 ? 1 : 0);
    this.jaw = o;
    if (this.stache) this.stache.setAttribute('transform', `translate(0 ${my - 7})`);
  }
  poseDrawn(dt, lh, rh, step, rot, vx, T) {
    for (const p of this.art) p.update(dt);
    const [nx, ny] = this.neck, lag = this.sp('lag', clamp(-rot * .3 - vx * .012, -12, 12), dt, 90, 8), lx = this.s.lx || 0, ly = this.s.ly || 0;
    this.headG.setAttribute('transform', `translate(${(lx * 5).toFixed(1)} ${(ly * 3 + (this.jaw || 0) * -4 + Math.sin(T * 2.3) * 1.6).toFixed(1)}) rotate(${(lag + Math.sin(T * 1.3) * 1.5).toFixed(1)} ${nx} ${ny})`);
    for (const l of this.limbs) {
      if (l.kind === 'arm') { const h = l.side ? rh : lh, to = Math.atan2(-h[0], h[1]) * 57.3 * .85, a = this.sp('la' + l.side, to, dt, 150, 14); l.g.setAttribute('transform', `rotate(${a.toFixed(1)} ${l.ox} ${l.oy})`); }
      else if (l.kind === 'leg') { const s = step * (l.side ? 1 : -1); l.g.setAttribute('transform', `rotate(${(s * 20).toFixed(1)} ${l.ox} ${l.oy}) translate(0 ${(-Math.max(0, s) * 8).toFixed(1)})`); }
      else l.g.setAttribute('transform', `translate(0 ${((this.jaw || 0) * 15).toFixed(1)})`);
    }
  }
}
const GUEST_SHAPES = ['round', 'tall', 'square', 'drop', 'cloud', 'star', 'mountain', 'seed'];
function guestSpec(b) {
  if (b.look) { const f = b.look.face; return { id: 'guest', name: String(b.name || 'Guest').slice(0, 24), shape: 'round', look: b.look, w: 260, h: 280, leg: 0, float: !!b.look.float, color: '#ff7b54', accent: '#ffe28a', scale: 1, eye: 24, gap: clamp(f.gap / f.r * 24, 24, 80), top: 'none', hat: 'none', wears: b.wears, lashes: !!b.lashes }; }
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d, shape = GUEST_SHAPES.includes(b.shape) ? b.shape : 'round';
  const [w, h] = { round: [224, 224], tall: [150, 268], square: [196, 206], drop: [204, 262], cloud: [256, 186], star: [262, 262], mountain: [264, 236], seed: [196, 226] }[shape];
  return { id: 'guest', name: String(b.name || 'Guest').slice(0, 24), shape, w, h, leg: 42, color: hex(b.color, '#ff7b54'), accent: hex(b.accent, '#ffe28a'), scale: 1, eye: 24, gap: 33, hat: HATS[b.hat] ? b.hat : 'none', top: 'hat', wears: b.wears, wearsColor: hex(b.accent, '#4b2c1a'), lashes: !!b.lashes };
}
