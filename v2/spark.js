// The wonder light: a small glowing question that pops out of whatever she asked with, floats up to the robots,
// and stays with them until the story begins. It says "we heard you" without a word.
class Spark {
  // above() gives the spot over the robots' heads on screen, landed(x, y) is called when the light gets there.
  constructor({ above, landed, leave, calm }) {
    Object.assign(this, { above, landed, leave, calm, on: false, t: 0, x: 0, y: 0 });
    const make = id => { const d = document.createElement('div'); d.id = id; d.setAttribute('aria-hidden', 'true'); d.hidden = true; document.body.append(d); return d; };
    this.flood = make('flood'); this.n = make('spark'); this.n.innerHTML = '<i></i><b>?</b>';
  }
  // Leaves from a button, or simply appears over the robots when there is none.
  from(el) {
    this.off(); const r = el && el.getBoundingClientRect(), to = this.above(); this.on = true; this.t = 0; this.there = this.calm || !r || !r.width; this.ending = false;
    this.a = this.there ? to : { x: r.x + r.width / 2, y: r.y + r.height / 2 }; [this.x, this.y] = [this.a.x, this.a.y]; this.n.className = ''; this.n.hidden = false; this.place(this.there ? 1 : .3);
    if (this.there) this.n.className = 'in'; else this.leave();
  }
  place(size) { this.n.style.transform = `translate(${this.x}px,${this.y}px) scale(${size})`; }
  update(dt) {
    if (!this.on) return; this.t += dt; const to = this.above();
    if (!this.there) {
      const k = Math.min(1, this.t / .7), e = 1 - (1 - k) ** 3, side = Math.sin(k * Math.PI) * 70 * (this.a.x > to.x ? 1 : -1);
      this.x = this.a.x + (to.x - this.a.x) * e + side; this.y = this.a.y + (to.y - this.a.y) * e; this.place(.3 + .7 * e + .25 * Math.sin(k * Math.PI));
      if (k === 1) { this.there = true; this.t = 0; this.landed(this.x, this.y); }
      return;
    }
    const f = 1 - Math.exp(-6 * dt); this.x += (to.x - this.x) * f; this.y += (to.y - this.y) * f; if (this.ending && this.t > .3) return this.fade('pop');
    const bob = this.calm ? 0 : Math.sin(this.t * 2.6); this.n.style.transform = `translate(${this.x}px,${this.y + bob * 7}px) scale(${1 + bob * .05}) rotate(${bob * 6}deg)`;
  }
  // The story takes over: the light opens up and fills the screen with the gold of the opening titles. False when there is nothing to open.
  async swell() {
    if (!this.on) return false; const me = this.a; while (this.on && this.a === me && !(this.there && this.t > (this.calm ? .9 : .25))) await new Promise(r => setTimeout(r, 30)); if (!this.on || this.a !== me) return false;
    if (this.calm) { this.off(); return false; }
    const w = innerWidth, h = innerHeight, r = Math.hypot(Math.max(this.x, w - this.x), Math.max(this.y, h - this.y)) + 4, f = this.flood; f.hidden = false; f.style.cssText = `width:${2 * r}px;height:${2 * r}px;left:${this.x - r}px;top:${this.y - r}px`;
    this.fade('pop'); const run = f.animate([{ transform: `scale(${30 / r})` }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.6,0,.7,.6)', fill: 'forwards' }); this.run = run;
    await run.finished.catch(() => {}); return this.run === run;
  }
  melt() { if (this.flood.hidden) return; const run = this.run; this.flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.catch(() => {}).then(() => { if (this.run === run) this.dry(); }); }
  dry() { this.run = null; this.flood.getAnimations().forEach(a => a.cancel()); this.flood.hidden = true; }
  // Done: once it has arrived, it goes out with a little pop. drop() is for when nothing was understood.
  pop() { if (this.on) this.ending = true; }
  drop() { if (this.on) this.fade('drop'); }
  fade(how) { this.on = false; const n = this.n, a = this.a; n.className = how; setTimeout(() => { if (!this.on && this.a === a) n.hidden = true; }, 380); }
  off() { this.on = false; this.n.hidden = true; this.dry(); }
}
