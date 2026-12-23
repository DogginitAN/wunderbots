// The director: performs beats one after another and can be paused, interrupted or sent home.
class Director {
  constructor(stage, voice, sound, ui) { Object.assign(this, { stage, voice, sound, ui, run: 0, speaking: null, calm: false }); }
  wait(s) { return new Promise(r => this.timers.push({ left: s, r })); }
  timers = [];
  tick(dt) {
    if (this.held) return;
    this.prepAhead();
    this.timers = this.timers.filter(t => (t.left -= dt) > 0 ? true : (t.r(), false));
    const j = this.speaking;
    for (const p of this.stage.cast.values()) p.talk = 0;
    if (j && j.live && j.began) { const k = this.voice.progress(j), p = this.stage.cast.get(j.who); if (p) { p.talk = 1; p.viseme = j.shut ? 0 : Voice.mouth(j.text, k); } this.ui.progress(k); }
  }
  // Record the next dozen beats, no more, so leaving early does not waste credits.
  // Who speaks is settled here, before recording, so the line that is recorded is always the line that is played.
  prepAhead() { if (this.script) for (const B = this.script.beats; this.prepped < B.length && this.prepped < (this.i || 0) + 12; this.prepped++) { const b = B[this.prepped]; if (b.t === 'guest') this.know(b); else if (b.who === 'guest' && !this.guestBeat) b.who = 'nova'; this.voice.prepBeat(b); } }
  know(b) { this.guestBeat = b; this.voice.guest = b.voice; }
  // The guest walks on, the first time or again after a ride.
  enter() { const s = this.stage, p = s.addActor(guestSpec(this.guestBeat), s.W / 2 + 220); p.y = p.ty; p.mood = 'happy'; s.layout(); this.ui.named('guest', p.name); this.met = true; }
  // After a ride the guest only comes along if the script gives it something to say there.
  comesAlong(script, i) { if (!this.met) return false; for (const b of script.beats.slice(i + 1)) { if (b.t === 'go' || b.t === 'guest') return false; if (b.who === 'guest') return true; } return false; }
  hold(on) { this.held = on; this.voice.hold(on); }
  stop() { this.run++; this.script = null; this.voice.studio.forget(); this.held = false; this.voice.hold(false); this.voice.stop(); this.speaking = null; this.ahead = new Map(); this.timers.splice(0).forEach(t => t.r()); }
  line(b) { let j = this.ahead.get(b); if (!j) { j = this.voice.queue(b.who, b.line); this.ahead.set(b, j); } return j; }
  async speak(b, onStart) {
    if (!b.line) { onStart && onStart(); return; }
    const me = this.run, j = this.line(b); await j.started; if (me !== this.run) return;
    this.speaking = j; this.ui.caption(b.who, b.line); onStart && onStart(); await j.done; if (this.speaking === j) this.speaking = null; if (me === this.run) this.ui.progress(1);
  }
  stageIt(b) { const s = this.stage, p = s.cast.get(b.who); for (const q of s.cast.values()) if (q !== p) { if (q.mood === 'surprised' || q.mood === 'grumpy' || q.mood === 'worried') q.mood = 'happy'; } if (p) p.mood = b.mood; s.focus(b.who); if (b.act && p) p.act(b.act); if (b.pop) { s.pop(b.pop, b.who); if (!b.sfx) this.sound.play('pop'); s.shakeT = .35; } if (b.sfx) { this.sound.play(b.sfx); if (b.sfx === 'rumble' || b.sfx === 'boom') s.shakeT = .9; } }
  // Fill the time until a line's recording is ready, for up to about 15 seconds.
  async ready(b, me, filler) { const t = performance.now(); for (let k = 0; this.voice.waiting(b) && me === this.run && performance.now() - t < 15000; k++) await filler(k); }
  // Look one line ahead so talk flows without gaps; stop at anything that breaks the scene.
  peek(script, i) { const n = script.beats[i + 1], c = script.beats[i]; if (n && n.t === 'say' && n.line && (c.t === 'say' || c.t === 'draw')) this.line(n); }
  async play(script, { from = 0, onBeat, filler, aside } = {}) {
    const me = ++this.run; this.ahead = new Map(); this.i = from; this.prepped = from; const g = script.beats.findIndex(b => b.t === 'guest'); if (!aside) { this.guestBeat = null; this.met = g >= 0 && g < from; } if (g >= 0) this.know(script.beats[g]); this.script = script;
    for (let i = from; ; i++) {
      if (filler && i >= script.beats.length && !script.done) { let k = 0; while (i >= script.beats.length && !script.done && me === this.run) { await filler(k++); } }
      const b = await script.at(i); if (me !== this.run) return 'stopped'; if (!b) return script.err && i < 3 ? 'failed' : 'over'; this.i = i; this.prepAhead(); if (filler) await this.ready(b, me, filler); if (me !== this.run) return 'stopped';
      this.i = i; onBeat && onBeat(i, b); const r = await this.beat(b, script, i, me); if (me !== this.run) return 'stopped'; if (r === 'end') return 'end';
    }
  }
  async beat(b, script, i, me) {
    const s = this.stage, gone = () => me !== this.run;
    if (b.t === 'meta') { this.ui.title(b); return; }
    if (b.t === 'guest') { this.know(b); this.enter(); this.sound.play('whoosh'); await this.wait(.7); return; }
    if (b.who === 'guest' && b.t !== 'go' && this.guestBeat && !s.cast.get('guest')) { this.enter(); await this.wait(.5); if (gone()) return; }
    if (b.t === 'say') { this.line(b); this.peek(script, i); if (s.board && s.board.stale) { s.hideBoard(); } else if (s.board) s.board.stale = true; await this.speak(b, () => this.stageIt(b)); if (gone()) return; await this.wait(.12); return; }
    if (b.t === 'draw') { this.line(b); this.peek(script, i); await this.speak(b, () => { this.sound.play('whoosh'); s.showBoard(b.pic); this.stageIt({ ...b, act: b.act || 'point' }); }); if (gone()) return; await this.wait(1.6); return; }
    if (b.t === 'go') {
      s.hideBoard(); this.sound.play('whoosh'); s.irisTo = 0; await this.wait(.5); if (gone()) return;
      const g = s.cast.get('guest'), stay = b.who === 'guest'; if (!stay) s.dropGuest(); else if (g) g.g.style.display = 'none';
      s.startRide(b.by); s.irisTo = 1; for (const id of ['nova', 'bolt', 'pip']) s.cast.get(id).mood = 'excited';
      const t0 = this.wait(3.1); await this.speak(b, () => { const p = s.cast.get(b.who); if (p) p.mood = b.mood; }); await t0; if (gone()) return;
      s.irisTo = 0; await this.wait(.5); if (gone()) return; s.dropGuest(); s.endRide(); s.setPlace(b.to, b.scenery); if (this.comesAlong(script, i)) this.enter(); s.camTo = { x: 0, y: 0, z: 1 }; for (const id of ['nova', 'bolt', 'pip']) { const p = s.cast.get(id); p.mood = 'happy'; } this.sound.music(1, PLACES[b.to].key); s.irisTo = 1; s.cast.get('bolt').act('jump'); await this.wait(.6); return;
    }
    if (b.t === 'ask') {
      s.hideBoard(); s.asking = true; for (const w of s.bits) if (w.kind === 'word') w.life = Math.min(w.life, w.t + .2); s.layout(); await this.speak(b, () => { this.stageIt(b); s.camTo = { x: 0, y: 0, z: 1 }; }); if (gone()) return;
      const pick = this.ui.choices(b.choices); s.focus(null); let chosen = null; pick.then(c => { chosen = c; });
      for (let k = 0; k < b.choices.length && !chosen && !gone(); k++) { const q = this.voice.queue(b.who, b.choices[k].label + '?'); await q.started; if (gone()) return; if (!chosen) { this.speaking = q; this.ui.glow(k); } await Promise.race([q.done, pick]); this.speaking = null; } this.ui.glow(-1);
      let c = await pick; if (gone()) return;
      for (;;) {
        this.voice.stop(); this.speaking = null; this.ui.mark(c); this.sound.play(c.ok ? 'ding' : 'boing');
        if (c.ok) { s.burst(26); for (const q of s.cast.values()) { q.mood = 'excited'; } s.cast.get('bolt').act('dance'); s.cast.get('nova').act('jump'); } else s.cast.get('bolt').act('wobble');
        const speaker = c.ok ? b.who : b.who; await this.speak({ who: speaker, mood: 'happy', line: c.reply || (c.ok ? 'Yes! You got it!' : 'Ooh, try another one!') }, () => { const p = s.cast.get(speaker); if (p) p.mood = c.ok ? 'excited' : 'silly'; }); if (gone()) return;
        if (c.ok) break; c = await this.ui.again(); if (gone()) return;
      }
      this.ui.clearChoices(); s.asking = false; s.layout(); for (const q of s.cast.values()) q.mood = 'happy'; await this.wait(.2); return;
    }
    if (b.t === 'end') {
      s.hideBoard(); await this.speak(b, () => this.stageIt(b)); if (gone()) return;
      this.sound.play('tada'); this.sound.music(2, PLACES[s.place].key); s.burst(110); s.camTo = { x: 0, y: 0, z: 1 }; for (const p of s.cast.values()) { p.mood = 'excited'; p.act('dance'); }
      await this.wait(3.3); return 'end';
    }
  }
}
