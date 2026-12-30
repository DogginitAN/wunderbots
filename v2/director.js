// If a character says it is doing something, it has to be seen doing it, even when the script forgot to say so.
const DOING = [['pounce', /pounc\w*/], ['run', /run(ning)?|rac(e|ing)|dash(ing)?|zoom(ing)?|chas(e|ing)/], ['hop', /hop(s|ping)?|bounc(e|ing)|skip(ping)?/], ['crawl', /crawl(ing)?|slither(ing)?|wriggl(e|ing)|squirm(ing)?/], ['sneak', /sneak(ing)?|tiptoe(ing)?|creep(ing)?/], ['dig', /dig(ging)?|burrow(ing)?/], ['swim', /swim(ming)?|paddl(e|ing)/], ['fly', /fly(ing)?|flap(ping)?/], ['climb', /climb(ing)?/], ['roll', /roll(ing)?/], ['stretch', /stretch(ing)?/], ['sleep', /sleep(ing)?|nap(ping)?|snor(e|ing)/], ['eat', /eat(ing)?|munch(ing)?|chew(ing)?|nibbl(e|ing)/], ['stomp', /stomp(ing)?|march(ing)?/], ['push', /push(ing)?|pull(ing)?/], ['throw', /throw(ing)?|toss(ing)?/], ['blow', /blow(ing)?/], ['jump', /jump(ing)?|leap(ing)?/], ['dance', /danc(e|ing)/], ['spin', /spin(ning)?|twirl(ing)?/], ['clap', /clap(ping)?/], ['hide', /hid(e|ing)/], ['shake', /shiver(ing)?|shak(e|ing)|trembl(e|ing)/]]
  .map(([act, re]) => ({ act, re: new RegExp('(?:^|[.!?] )(?:okay |now |ready |and )?(?:(?:watch|look at|see) (?:me|us|this)[,.!:]? (?:i can )?|let me |here i (?:go|come)[,.!]? |i(?: a|\\W)m (?:just |still |only )?|i can |(?:let us|let\\Ws|everybody|everyone)(?: all)? )?(?:' + re.source + ')(?=[^a-z]|$)', 'i') }));
function actFor(b) { if (b.act) return b.act; const l = b.line || ''; if (/\b(not|never|n't|cannot|why|how|did|when|if)\b/i.test(l)) return ''; const d = DOING.find(d => d.re.test(l)); return d ? d.act : ''; }
// When things happen in the title song, in seconds.
const TITLES = { names: [.35, 2.2, 3.2], question: 4.2, trip: 5.2, logo: 6.9, shout: 10.8, end: 12.6 };
const together = b => b.all || /^(okay |now )?(let us|let's|everybody|everyone|all together)\b/i.test(b.line || '');
// The director: performs beats one after another and can be paused, interrupted or sent home.
class Director {
  constructor(stage, voice, sound, ui) { Object.assign(this, { stage, voice, sound, ui, run: 0, speaking: null, calm: false }); }
  wait(s, soft) { return this.hop ? Promise.resolve() : new Promise(r => this.timers.push({ left: s, r, soft })); }
  timers = [];
  tick(dt) {
    if (this.held) return;
    this.prepAhead();
    this.timers = this.timers.filter(t => (t.left -= dt) > 0 ? true : (t.r(), false));
    const j = this.speaking; this.sound.duck(!!(j && j.live && j.began), dt);
    for (const p of this.stage.cast.values()) p.talk = 0;
    if (j && j.live && j.began) { const k = this.voice.progress(j), p = this.stage.cast.get(j.who); if (p) { p.talk = 1; p.viseme = j.shut ? 0 : Voice.mouth(j.text, k); } this.ui.progress(k); }
  }
  // Record the next dozen beats, no more, so leaving early does not waste credits.
  // Who speaks is settled here, before recording, so the line that is recorded is always the line that is played.
  prepAhead() { if (this.script) for (const B = this.script.beats; this.prepped < B.length && this.prepped < (this.i || 0) + 12; this.prepped++) { const b = B[this.prepped]; if (b.t === 'guest') this.know(b); else if (b.who === 'guest' && !this.guestBeat) b.who = 'nova'; this.voice.prepBeat(b); if (b.t === 'real') this.photo(b); } }
  // The photo for a real-life moment, asked for early and only once. findPhoto is set by the page; without it there are no photos.
  photos = new Map();
  photo(b) { const k = b.of + '|' + b.show; if (!this.photos.has(k)) { const p = this.findPhoto ? this.findPhoto(b).catch(() => { this.photos.delete(k); return null; }) : Promise.resolve(null); this.photos.set(k, p); } return this.photos.get(k); }
  know(b) { this.guestBeat = b; this.voice.guest = b.voice; }
  // The guest walks on, the first time or again after a ride.
  enter() { const s = this.stage, p = s.addActor(guestSpec(this.guestBeat), s.W / 2 + 220); p.y = p.ty; p.hurry = true; p.mood = 'happy'; s.layout(); for (const id of ['nova', 'bolt', 'pip']) { const q = s.cast.get(id); if (q) q.look = [1, 0]; } this.ui.named('guest', p.name); this.met = true; }
  // After a ride the guest only comes along if the script gives it something to say there.
  comesAlong(script, i) { if (!this.met) return false; for (const b of script.beats.slice(i + 1)) { if (b.t === 'go' || b.t === 'guest') return false; if (b.who === 'guest') return true; } return false; }
  // Does the guest travel with them? Yes if it has something to say there, if the line says so, or if that part is not written yet.
  rides(b, script, i) {
    if (!this.met || !this.stage.cast.get('guest') || /\b(good ?bye|bye|see you|farewell|stay here)\b/i.test(b.line || '')) return false;
    const after = script.beats.slice(i + 1), known = script.done || after.some(x => x.t === 'go' || x.t === 'guest' || x.t === 'end');
    return !known || this.comesAlong(script, i) || /\b(come|comes|coming|bring|bringing|take|taking)\b|\bwith (us|me|you)\b/i.test(b.line || '');
  }
  hold(on) { this.held = on; this.voice.hold(on); }
  // On to the next line. Whatever is being said, shown or asked ends at once.
  skip() { if (!this.live || this.hop || this.held) return; this.hop = true; this.hands.clear(); this.voice.stop(); this.speaking = null; this.ahead = new Map(); this.timers.splice(0).forEach(t => t.soft || t.r()); if (this.skipped) this.skipped(); }
  stop() { this.stage.hideReal(); this.ui.credit(''); this.live = this.hop = false; this.hands.clear(); this.run++; this.script = null; this.voice.studio.forget(); this.held = false; this.voice.stop(); this.voice.hold(false); this.speaking = null; this.ahead = new Map(); this.timers.splice(0).forEach(t => t.r()); }
  line(b) { let j = this.ahead.get(b); if (!j) { j = this.voice.queue(b.who, b.line); this.ahead.set(b, j); } return j; }
  async speak(b, onStart) {
    if (!b.line || this.hop) { onStart && onStart(); return; }
    const me = this.run, j = this.line(b); await j.started; if (me !== this.run) return;
    this.speaking = j; this.ui.caption(b.who, b.line); onStart && onStart(); await j.done; if (this.speaking === j) this.speaking = null; if (me === this.run) this.ui.progress(1);
  }
  stageIt(b) { const s = this.stage, p = s.cast.get(b.who); for (const q of s.cast.values()) if (q !== p) { if (q.mood === 'surprised' || q.mood === 'grumpy' || q.mood === 'worried') q.mood = 'happy'; } if (p) p.mood = b.mood; s.focus(b.who); const act = actFor(b); if (act && p) { if (ROAMING.includes(act) && !s.ride) s.castG.appendChild(p.g); p.act(act); }
    if (ROAMING.includes(act)) s.camTo = { x: 0, y: 0, z: 1 };
    if (act && together(b)) this.later(.12, () => { for (const id of ['nova', 'bolt', 'pip']) if (id !== b.who && s.cast.get(id)) s.cast.get(id).act(act, p && p.action ? p.action.dir : 1); }); else this.react(b, act);
    if (b.pop) { s.pop(b.pop, b.who); if (!b.sfx) this.sound.play('pop'); s.shakeT = .35; } const heard = ACT_SOUND[act]; if (heard && !b.sfx && p && !s.ride) this.sound.play(heard[0], .5, heard[1]);
    if (b.sfx) { this.sound.play(b.sfx); if (b.sfx === 'rumble' || b.sfx === 'boom') s.shakeT = .9; } }
  later(sec, f) { const me = this.run; if (!this.hop) this.wait(sec, true).then(() => { if (me === this.run) f(); }); }
  // Listeners are part of the joke: they jump at a bang, gasp at a surprise, giggle at a clown and nod along to an answer.
  react(b, act) {
    const s = this.stage, others = [...s.cast.values()].filter(q => q.id !== b.who); if (!others.length) return;
    const k = this.beatNo = (this.beatNo || 0) + 1, one = others[k % others.length], len = Math.max(1, b.line.length / 15), set = (q, mood, a) => { if (this.speaking && this.speaking.who === q.id) return; if (mood) q.mood = mood; if (a) q.act(a); };
    if (b.pop || ['fall', 'boom', 'stomp'].includes(act) || b.sfx === 'boom') { others.forEach((q, i) => this.later(.12 + i * .07, () => set(q, 'surprised', 'flinch'))); this.later(1.3, () => others.forEach((q, i) => set(q, 'happy', i % 2 ? 'giggle' : null))); }
    else if (b.mood === 'surprised' || b.mood === 'worried') this.later(len * .7, () => others.forEach((q, i) => set(q, b.mood === 'worried' && q.id !== 'pip' ? 'thinking' : 'surprised', i === k % others.length ? 'gasp' : null)));
    else if (b.mood === 'silly' || act && ROAMING.includes(act)) { this.later(.5, () => set(one, 'surprised', 'lean')); this.later(len * .8, () => others.forEach((q, i) => this.later(i * .11, () => set(q, q.id === 'nova' && b.who === 'bolt' && k % 2 ? 'grumpy' : 'happy', q.id === 'nova' && b.who === 'bolt' && k % 2 ? 'shake' : 'giggle')))); }
    else if (b.mood === 'explaining' || b.mood === 'proud') { this.later(.3, () => others.forEach(q => set(q, q === one ? 'thinking' : null, 'lean'))); this.later(len * .85, () => set(one, 'happy', 'nod')); }
    else if (b.mood === 'thinking') this.later(len * .6, () => set(one, 'thinking', 'lean'));
    else if (b.mood === 'excited') this.later(len * .6, () => others.forEach(q => set(q, 'excited', q === one ? 'jump' : null)));
    else this.later(len * .6, () => set(one, null, 'nod'));
  }
  // The breath after a line. A gag gets time to land, a question hangs for a moment, and one character carrying on hardly pauses.
  breath(b, next) {
    const p = this.stage.cast.get(b.who), left = p ? p.busy() : 0; let s = next && next.who === b.who ? .2 : .32;
    if (/\?$/.test(b.line)) s += .12; if (b.mood === 'surprised' || b.mood === 'shy') s += .15; if (b.pop || b.mood === 'silly') s += .4;
    return Math.max(s, Math.min(left - .25, 2));
  }
  // Fill the time until a line's recording is ready, for up to about 15 seconds.
  async ready(b, me, filler) { const t = performance.now(); for (let k = 0; this.voice.waiting(b) && me === this.run && performance.now() - t < 15000; k++) await filler(k); }
  // Look one line ahead so talk flows without gaps; stop at anything that breaks the scene.
  peek(script, i) { const n = script.beats[i + 1], c = script.beats[i]; if (n && n.t === 'say' && n.line && (c.t === 'say' || c.t === 'draw')) this.line(n); }
  async play(script, { from = 0, onBeat, filler, aside } = {}) {
    const me = ++this.run; this.ahead = new Map(); this.i = from; this.prepped = from; const g = script.beats.findIndex(b => b.t === 'guest'); if (!aside) { this.guestBeat = null; this.met = g >= 0 && g < from; } if (g >= 0) this.know(script.beats[g]); this.script = script;
    for (let i = from; ; i++) {
      this.live = this.hop = false; // nothing to skip while waiting for the next line to be written or recorded
      if (filler && i >= script.beats.length && !script.done) { let k = 0; while (i >= script.beats.length && !script.done && me === this.run) { await filler(k++); } }
      const b = await script.at(i); if (me !== this.run) return 'stopped'; if (!b) return script.err && i < 3 ? 'failed' : 'over'; this.i = i; this.prepAhead(); if (filler) await this.ready(b, me, filler); if (me !== this.run) return 'stopped';
      this.i = i; this.live = true; this.step = (this.step || 0) + 1; this.out = new Promise(r => { this.skipped = () => r(null); }); onBeat && onBeat(i, b); const r = await this.beat(b, script, i, me); if (me !== this.run) return 'stopped'; if (r === 'end') return 'end';
    }
  }
  // The title song. It plays while the new story is being written and the first voices are recorded, so asking a question starts the show at once.
  // warm: the screen is already gold, so there is no dark start.
  async opening(warm) {
    this.live = true; this.hop = false; const me = this.run, s = this.stage, gone = () => me !== this.run, team = ['nova', 'bolt', 'pip'].map(id => s.cast.get(id)), floor = team.map(p => p.ty);
    s.irisR = s.irisTo = warm ? 1 : 0; s.titles(true); team.forEach(p => { p.x = p.tx; p.y = p.ty = FLOOR + 560; p.look = [0, 0]; });
    const sung = await this.sound.theme(); if (gone()) return; s.irisTo = 1; let at = 0; const until = async t => { await this.wait(Math.max(0, t - at)); at = t; };
    for (let i = 0; i < 3; i++) { await until(TITLES.names[i]); if (gone()) return; const p = team[i]; p.ty = floor[i]; p.mood = 'excited'; p.act(['jump', 'flip', 'spin'][i]); if (!sung) this.sound.play('boing'); }
    await until(TITLES.question); if (gone()) return; team.forEach((p, i) => { p.mood = i === 1 ? 'silly' : 'thinking'; p.act(['shrug', 'look', 'nod'][i]); });
    await until(TITLES.trip); if (gone()) return; team.forEach(p => { p.mood = 'excited'; p.act('run', 1); });
    await until(TITLES.logo); if (gone()) return; s.logo(); team.forEach(p => p.act('dance')); if (!sung) this.sound.play('tada');
    await until(TITLES.shout); if (gone()) return; s.burst(70); team.forEach(p => p.act('jump'));
    await until(TITLES.end); if (gone()) return; s.irisTo = 0; await this.wait(.5); if (gone()) return;
    s.titles(false); this.sound.music(1, s.place); s.irisTo = 1; team.forEach(p => { p.mood = 'happy'; }); await this.wait(.4); if (gone()) return; this.live = this.hop = false;
  }
  async beat(b, script, i, me) {
    const s = this.stage, gone = () => me !== this.run;
    if (b.t === 'meta') { this.ui.title(b); return; }
    if (b.t === 'guest') { this.know(b); this.enter(); this.sound.play('whoosh'); await this.wait(1.15); return; }
    if (b.who === 'guest' && b.t !== 'go' && this.guestBeat && !s.cast.get('guest')) { this.enter(); await this.wait(1); if (gone()) return; }
    if (b.t === 'say') { this.line(b); this.peek(script, i); if (s.board && s.board.stale) { s.hideBoard(); } else if (s.board) s.board.stale = true; await this.speak(b, () => this.stageIt(b)); if (gone()) return; await this.wait(this.breath(b, script.beats[i + 1])); return; }
    if (b.t === 'draw') { this.line(b); this.peek(script, i); await this.speak(b, () => { this.sound.play('whoosh'); s.showBoard(b.pic); this.stageIt({ ...b, act: b.act || 'point' }); }); if (gone()) return; await this.wait(1.6); return; }
    if (b.t === 'real') { // out of the cartoon for a moment, to see the thing itself. No photo, no moment: the story carries on without it
      const ph = await Promise.race([this.photo(b), this.out, this.wait(4).then(() => null)]); if (gone() || !ph || this.hop) return;
      s.hideBoard(); this.ui.hush(); s.irisTo = 0; await this.wait(.5); if (gone()) return; s.showReal(ph); this.ui.credit(ph.credit); this.sound.play('sparkle'); s.irisTo = 1; await this.wait(.5); if (gone()) return;
      await this.speak(b, () => this.stageIt({ ...b, act: b.act && !ROAMING.includes(b.act) ? b.act : 'point' })); if (gone()) return; await this.wait(2.6); if (gone()) return; this.ui.hush();
      s.irisTo = 0; await this.wait(.5); if (gone()) return; s.hideReal(); this.ui.credit(''); s.irisTo = 1; await this.wait(.4); return;
    }
    if (b.t === 'go') {
      s.hideBoard(); this.ui.hush(); s.leave(); await this.wait(.65); if (gone()) return; this.sound.play('whoosh'); s.irisTo = 0; await this.wait(.5); if (gone()) return;
      const g = s.cast.get('guest'), hangs = this.rides(b, script, i); if (!hangs) { if (b.who !== 'guest') s.dropGuest(); else if (g) g.g.style.display = 'none'; }
      s.startRide(b.by, hangs); if (hangs) this.later(1.5, () => { const q = s.cast.get('bolt'); if (q && s.ride) { q.look = [-.9, .8]; q.mood = 'silly'; } }); this.sound.ride(); s.irisTo = 1; for (const id of ['nova', 'bolt', 'pip']) s.cast.get(id).mood = 'excited';
      const t0 = this.wait(3.1); await this.speak(b, () => { const p = s.cast.get(b.who); if (p) p.mood = b.mood; }); await t0; if (gone()) return; this.ui.hush(); s.ride.off = s.ride.t; this.sound.play('whoosh'); await this.wait(.35); if (gone()) return;
      s.irisTo = 0; await this.wait(.5); if (gone()) return; s.dropGuest(); s.endRide(); s.setPlace(b.to, b.scenery); if (hangs || this.comesAlong(script, i)) this.enter(); s.arrive(); s.camTo = { x: 0, y: 0, z: 1 }; for (const id of ['nova', 'bolt', 'pip']) { const p = s.cast.get(id); p.mood = 'happy'; } this.sound.music(1, b.to); s.irisTo = 1; await this.wait(1.25); if (gone()) return; s.cast.get('bolt').act('jump'); if (hangs && s.cast.get('guest')) s.cast.get('guest').act('wobble'); await this.wait(.3); return;
    }
    if (b.t === 'ask') {
      s.hideBoard(); s.asking = true; for (const w of s.bits) if (w.kind === 'word') w.life = Math.min(w.life, w.t + .2); s.layout(); const step = this.step, out = this.out, tidy = () => { this.ui.clearChoices(); s.asking = false; s.layout(); }; let chosen = null, show; const pick = Promise.race([out, new Promise(r => { show = r; }).then(() => this.hop || step !== this.step || gone() ? out : this.ui.choices(b.choices))]); pick.then(c => { chosen = c; });
      // the picture cards come up while the question is still being asked, so there is always something to look at
      await Promise.race([this.speak(b, () => { this.stageIt(b); s.camTo = { x: 0, y: 0, z: 1 }; this.later(.9, show); }).then(show), pick]); if (gone()) return; s.focus(null);
      for (let k = 0; k < b.choices.length && !chosen && !this.hop && !gone(); k++) { const q = this.voice.queue(b.who, b.choices[k].label + '?'); await q.started; if (gone()) return; if (!chosen) { this.speaking = q; this.ui.glow(k); } await Promise.race([q.done, pick]); this.speaking = null; } this.ui.glow(-1);
      let c = await pick; if (gone()) return; if (!c) return tidy();
      for (;;) {
        this.voice.stop(); this.speaking = null; this.ui.mark(c); this.sound.play(c.ok ? 'ding' : 'boing');
        if (c.ok) { s.burst(26); for (const q of s.cast.values()) { q.mood = 'excited'; } s.cast.get('bolt').act('dance'); s.cast.get('nova').act('jump'); } else s.cast.get('bolt').act('wobble');
        const speaker = c.ok ? b.who : b.who; await this.speak({ who: speaker, mood: 'happy', line: c.reply || (c.ok ? 'Yes! You got it!' : 'Ooh, try another one!') }, () => { const p = s.cast.get(speaker); if (p) p.mood = c.ok ? 'excited' : 'silly'; }); if (gone()) return;
        if (c.ok || this.hop) break; c = await Promise.race([out, this.ui.again()]); if (gone()) return; if (!c) return tidy();
      }
      this.ui.clearChoices(); s.asking = false; s.layout(); for (const q of s.cast.values()) q.mood = 'happy'; await this.wait(.2); return;
    }
    if (b.t === 'do') { // her turn: the story waits for her hand
      s.hideBoard(); s.asking = true; for (const w of s.bits) if (w.kind === 'word') w.life = Math.min(w.life, w.t + .2); s.layout(); const p = s.cast.get(b.who), to = s.cast.get(b.to) || s.cast.get('guest') || p; if (p) p.mood = b.mood; s.focus(b.who); s.camTo = { x: 0, y: 0, z: 1 };
      const all = this.hands.play(b, to); await Promise.race([this.speak(b), all]); if (gone()) return; s.focus(null); await all; if (gone()) return;
      if (!this.hop) { this.voice.stop(); this.speaking = null; s.burst(20); await this.speak({ who: b.who, mood: 'excited', line: b.yay }, () => { if (p) p.mood = 'excited'; }); if (gone()) return; await this.wait(.4); if (gone()) return; }
      this.hands.clear(); s.asking = false; s.layout(); return;
    }
    if (b.t === 'end') {
      s.hideBoard(); await this.speak(b, () => this.stageIt(b)); if (gone()) return;
      this.sound.play('tada'); this.sound.music(2, s.place); s.burst(110); s.camTo = { x: 0, y: 0, z: 1 }; for (const p of s.cast.values()) { p.mood = 'excited'; p.act('dance'); }
      await this.wait(3.3); return 'end';
    }
  }
}
