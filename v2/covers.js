// Picture-book covers: the story's own guest, standing in the place where the robots met them.
const COVER = { w: 400, h: 270 };
// What a cover needs to know about a story. Small enough to travel with the shelf.
function coverOf(beats) {
  const at = beats.findIndex(b => b.t === 'guest'), go = beats.filter((b, i) => b.t === 'go' && (at < 0 || i < at)).pop() || beats.find(b => b.t === 'go');
  return { guest: at < 0 ? null : beats[at], to: go ? go.to : 'clubhouse' };
}
function coverArt(c) {
  const svg = el('svg', { width: COVER.w * 1.5, height: COVER.h * 1.5, viewBox: `${-COVER.w / 2} ${FLOOR + 26 - COVER.h} ${COVER.w} ${COVER.h}`, style: 'position:absolute;left:-9999px;top:0', 'aria-hidden': 'true' }, document.body);
  try {
    const place = PLACES[c.to] ? c.to : 'garden'; el('g', {}, svg).innerHTML = PLACES[place].art(); // fixed art from stage.js only
    const cast = c.guest ? [[guestSpec(c.guest), 0]] : [[BOTS.nova, -96], [BOTS.pip, 104]];
    for (const [spec, x] of cast) {
      const p = new Puppet(spec, svg); p.x = p.tx = x; p.y = p.ty = FLOOR; p.mood = 'excited'; p.blink = 99; p.look = [0, .1]; p.seed = .4;
      const tall = spec.h + (spec.leg || 0) + (spec.hat && spec.hat !== 'none' || spec.top === 'nova' ? 50 : 0) + (spec.float ? 58 : 0); p.size = p.tsize = Math.min(.92, 226 / tall, 330 / (spec.w || 200));
      for (let i = 0; i < 50; i++) p.update(.03, i * .03);
    }
    svg.removeAttribute('style'); return new XMLSerializer().serializeToString(svg);
  } finally { svg.remove(); }
}
// Covers are drawn one at a time between frames and kept as small photos, so a long shelf still scrolls smoothly.
const covers = { made: new Map(), line: Promise.resolve(),
  of(id, info) { if (!this.made.has(id)) this.made.set(id, this.line = this.line.then(() => this.make(id, info)).catch(() => null)); return this.made.get(id); },
  async make(id, info) {
    const name = 'cover1-' + id, old = await kept(name); if (old) return URL.createObjectURL(old);
    await new Promise(r => setTimeout(r, 30)); const c = info(), from = URL.createObjectURL(new Blob([coverArt(c)], { type: 'image/svg+xml' }));
    try {
      const img = new Image(); img.src = from; await img.decode();
      const cv = document.createElement('canvas'); cv.width = COVER.w * 1.5; cv.height = COVER.h * 1.5; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const photo = await new Promise(r => cv.toBlob(r, 'image/jpeg', .86)); if (!photo) return null; keep(name, photo); return URL.createObjectURL(photo);
    } finally { URL.revokeObjectURL(from); }
  } };
