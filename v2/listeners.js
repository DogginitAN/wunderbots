// The robots listening. While she talks they lean in and move with her voice, they nod when she takes a breath, and they look at each other when she is done.
// On the question screen the story behind stands still, so there the three step up to the microphone themselves, on a small stage of their own.
class Listeners {
  // home() gives the robots that are already on the big stage, for the home screen.
  constructor(svg, { home, calm }) {
    Object.assign(this, { svg, home, calm, t: 0, level: 0, on: false, spoke: 0, hush: 0 }); this.crew = new Map(); svg.setAttribute('viewBox', '-430 0 860 236');
    ['nova', 'bolt', 'pip'].forEach((id, i) => { const p = new Puppet(BOTS[id], svg); p.x = p.tx = [-250, 0, 235][i]; p.size = p.tsize = [.8, .98, 1.1][i]; p.up = [292, 268, 252][i]; p.y = p.ty = p.up + 280; this.crew.set(id, p); });
  }
  get front() { return document.body.dataset.view === 'hand' ? this.crew : this.home(); }
  // They pop up from behind the question box, one after another.
  arrive() { let i = 0; for (const p of this.crew.values()) { p.mood = 'happy'; p.action = null; p.talk = p.hear = 0; p.y = p.ty = p.up + 280; p.look = [-p.x / 400, .5]; setTimeout(() => { p.ty = p.up; }, 90 * i++); } }
  open() { this.on = true; this.level = this.spoke = this.hush = this.nods = 0; for (const p of this.front.values()) { p.mood = 'happy'; p.action = null; } }
  heard(loud) { this.loud = loud; }
  // over(true): she has asked something, and they get to wondering. over(false): nothing was heard.
  over(asked) {
    if (!this.on) return; this.on = false; let i = 0;
    for (const p of this.front.values()) { p.mood = asked ? ['excited', 'surprised', 'thinking'][i] : 'happy'; if (asked && !this.calm) p.act(['nod', 'jump', 'gasp'][i]); i++; }
  }
  rest() { this.on = false; for (const p of [...this.crew.values(), ...this.home().values()]) p.hear = 0; }
  // says: { who, text, k } while a robot is talking on the question screen, so its mouth moves.
  update(dt, says) {
    const mine = document.body.dataset.view === 'hand'; this.t += dt; const to = this.on ? Math.min(1, (this.loud || 0) * 8) : 0; this.level += (to - this.level) * (1 - Math.exp(-(to > this.level ? 16 : 5) * dt));
    if (this.on) {
      if (to > .12) { this.spoke += dt; this.hush = 0; } else this.hush += dt;
      if (this.spoke > .7 && this.hush > .45 && this.hush < 5) { this.spoke = 0; const p = [...this.front.values()][this.nods++ % 3]; if (p && !p.busy()) p.act('nod'); } // "mm-hm"
      let i = 0; for (const p of this.front.values()) { p.hear = this.level * (this.calm ? .4 : 1); p.look = [clamp(-.55 - p.x / 420, -1, 1), mine ? .75 : .6]; p.mood = this.spoke || this.nods ? ['excited', 'surprised', 'happy'][i] : 'happy'; if (p.mood === 'excited') p.mood = 'explaining'; i++; }
    } else for (const p of this.front.values()) if (p.hear) p.hear = Math.max(0, p.hear - dt * 3);
    if (!mine) return;
    for (const p of this.crew.values()) { p.talk = says && says.who === p.id ? 1 : 0; if (p.talk) p.viseme = Voice.mouth(says.text, says.k); p.update(dt, this.t); }
  }
}
