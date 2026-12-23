// Pictures the AI draws: a small, checked list of shapes with motion. Never raw markup.
const num = (v, d = 0, lo = -2000, hi = 2000) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, lo, hi) : d;
const paint = (v, d) => typeof v === 'string' && (/^#[0-9a-f]{3,8}$/i.test(v) || v === 'none' || v === 'white' || v === 'black') ? v : d;
const MOVES = ['spin', 'bob', 'pulse', 'shake', 'rise', 'fall', 'drift', 'grow', 'swing', 'blink', 'orbit', 'slide'];
const LIMBS = ['arm', 'leg', 'jaw'];
class Picture {
  constructor(pic, layer) { this.movers = []; this.limbs = []; this.count = 0; this.g = el('g', {}, layer); this.t = 0; this.add(Array.isArray(pic && pic.parts) ? pic.parts : [], this.g, 0); }
  add(parts, parent, depth) {
    for (const p of parts) {
      if (!p || typeof p !== 'object' || ++this.count > 140 || depth > 3) continue;
      const limb = LIMBS.find(k => p[k]), hold = limb ? el('g', {}, parent) : parent; // a drawn arm, leg or jaw is worked by its puppet
      const g = el('g', {}, hold), x = num(p.x), y = num(p.y);
      const a = { fill: paint(p.fill, p.s === 'line' ? 'none' : '#ffffff'), opacity: num(p.op, 1, 0, 1) };
      if (p.stroke) { a.stroke = paint(p.stroke, INK); a['stroke-width'] = num(p.sw, 4, 0, 60); a['stroke-linecap'] = 'round'; a['stroke-linejoin'] = 'round'; }
      let cx = x, cy = y, fr = 30;
      if (p.s === 'circle') { fr = num(p.r, 20, 0, 600); el('circle', { ...a, cx: x, cy: y, r: fr }, g); }
      else if (p.s === 'ellipse') { fr = num(p.ry, 20, 0, 600); el('ellipse', { ...a, cx: x, cy: y, rx: num(p.rx, 30, 0, 900), ry: fr }, g); }
      else if (p.s === 'rect') { const w = num(p.w, 40, 0), h = num(p.h, 40, 0); cx += w / 2; cy += h / 2; fr = Math.min(w, h) / 2; el('rect', { ...a, x, y, width: w, height: h, rx: num(p.r, 0, 0, 200) }, g); }
      else if (p.s === 'line') { const x2 = num(p.x2), y2 = num(p.y2); cx = (x + x2) / 2; cy = (y + y2) / 2; el('line', { x1: x, y1: y, x2, y2, stroke: paint(p.stroke, INK), 'stroke-width': num(p.sw, 5, 0, 60), 'stroke-linecap': 'round', opacity: a.opacity }, g); }
      else if (p.s === 'path') { if (typeof p.d !== 'string' || p.d.length > 1500 || !/^[MmLlHhVvCcSsQqTtAaZz0-9\s,.eE+-]+$/.test(p.d)) continue; const n = el('path', { ...a, d: p.d }, g); if (x || y) n.setAttribute('transform', `translate(${x} ${y})`); if (p.ox === undefined) { try { const b = n.getBBox(); cx = x + b.x + b.width / 2; cy = y + b.y + b.height / 2; } catch (e) {} } }
      else if (p.s === 'text') { const n = el('text', { ...a, x, y, 'font-size': num(p.size, 30, 8, 120), 'text-anchor': 'middle', 'font-family': '"Titan One", "Arial Rounded MT Bold", sans-serif' }, g); n.textContent = String(p.text || '').slice(0, 24); }
      else if (p.s === 'group') { const i = el('g', { transform: `translate(${x} ${y})` }, g); this.add(Array.isArray(p.parts) ? p.parts : [], i, depth + 1); }
      else continue;
      if (p.face) { // anything can be alive
        const r = clamp(fr * .5, 5, 46), f = el('g', { transform: `translate(${cx} ${cy})` }, g);
        for (const s of [-1, 1]) { el('circle', { cx: s * r * .55, cy: -r * .2, r: r * .38, fill: '#fff' }, f); el('circle', { cx: s * r * .5, cy: -r * .16, r: r * .2, fill: INK }, f); }
        el('path', { d: p.face === 'sad' ? `M${-r * .4} ${r * .7}Q0 ${r * .3} ${r * .4} ${r * .7}` : `M${-r * .4} ${r * .42}Q0 ${r * .9} ${r * .4} ${r * .42}`, fill: 'none', stroke: INK, 'stroke-width': Math.max(2, r * .12), 'stroke-linecap': 'round' }, f);
      }
      if (limb) {
        let ox = cx, oy = cy; if (p.s !== 'group') try { const b = g.getBBox(); ox = b.x + b.width / 2; oy = b.y + Math.min(8, b.height / 2); } catch (e) {}
        this.limbs.push({ g: hold, kind: limb, side: p[limb] === 2 || p[limb] === 'right' ? 1 : 0, ox: num(p.ox, ox), oy: num(p.oy, oy) });
      }
      const m = p.move;
      if (m && MOVES.includes(m.do)) this.movers.push({ g, do: m.do, dur: num(m.dur, 2, .2, 60), amt: m.amt === undefined ? null : num(m.amt), dly: num(m.wait, 0, 0, 20), ox: num(p.ox, cx), oy: num(p.oy, cy) });
    }
  }
  update(dt) {
    this.t += dt;
    for (const m of this.movers) {
      const t = this.t - m.dly, live = t > 0, u = live ? (t / m.dur) % 1 : 0, w = Math.sin(u * Math.PI * 2), amt = (d) => m.amt === null ? d : m.amt; let tr = '', op = 1;
      switch (m.do) {
        case 'spin': tr = `rotate(${u * 360 * Math.sign(amt(1) || 1)} ${m.ox} ${m.oy})`; break;
        case 'swing': tr = `rotate(${w * amt(15)} ${m.ox} ${m.oy})`; break;
        case 'bob': tr = `translate(0 ${w * amt(10)})`; break;
        case 'shake': tr = `translate(${Math.sin(t * 50) * (live ? amt(3) : 0)} ${Math.cos(t * 43) * (live ? amt(3) * .6 : 0)})`; break;
        case 'rise': tr = `translate(0 ${-u * amt(120)})`; op = live ? Math.min(1, u * 6, (1 - u) * 4) : 0; break;
        case 'fall': tr = `translate(0 ${u * amt(120)})`; op = live ? Math.min(1, u * 6, (1 - u) * 4) : 0; break;
        case 'drift': tr = `translate(${-u * amt(200)} 0)`; break;
        case 'slide': { const k = live ? 1 - Math.pow(1 - clamp(t / m.dur, 0, 1), 3) : 0; tr = `translate(${amt(100) * k} 0)`; break; }
        case 'orbit': { const R = amt(60); tr = `translate(${Math.cos(u * 6.283) * R} ${Math.sin(u * 6.283) * R})`; break; }
        case 'blink': op = live && u > .5 ? .15 : 1; break;
        case 'pulse': case 'grow': { const k = m.do === 'pulse' ? 1 + w * amt(.12) : live ? 1 - Math.pow(1 - clamp(t / m.dur, 0, 1), 3) : 0.001; tr = `translate(${m.ox} ${m.oy}) scale(${k}) translate(${-m.ox} ${-m.oy})`; break; }
      }
      m.g.setAttribute('transform', tr); if (op !== 1 || m.last !== 1) m.g.setAttribute('opacity', op); m.last = op;
    }
  }
}
