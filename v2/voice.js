// Voices. A recorded clip (ElevenLabs) if there is one, then Claude's voices, then the device's own, then silent captions.
class Voice {
  constructor() {
    this.cast = { nova: { voice: 'airy', rate: 1.05 }, bolt: { voice: 'rounded', rate: 1.16 }, pip: { voice: 'glassy', rate: .96 }, guest: { voice: 'buttery', rate: 1 } };
    this.pitch = { nova: 1.35, bolt: .95, pip: 1.75, guest: .75 }; this.jobs = new Map(); this.mode = 'device'; this.n = 0; this.studio = new Studio(); this.guest = 'showman'; this.el = new Audio(); this.el.preload = 'auto'; this.el.setAttribute('playsinline', ''); this.aside = new Audio(); this.aside.setAttribute('playsinline', '');
  }
  setClaude(t) {
    if (!t) return; this.t = t; this.mode = 'claude';
    t.onLine(({ id }) => { for (const j of this.jobs.values()) j.live = false; const j = this.jobs.get(id); if (j) { j.live = true; j.ms = 0; j.go(); } });
    t.onPosition(({ ms }) => { for (const j of this.jobs.values()) if (j.live) { j.ms = ms; j.at = performance.now(); } });
  }
  // Lines play through sound.js (this.sound), together with the music. The two players here only step in when that cannot play.
  // iPads only let sound start from a tap, and only for a player that has already played once, so one player is reused for every clip.
  unlock() {
    if (!this.spoke && window.speechSynthesis) { this.spoke = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} } // the device's own voice also needs one go inside a tap
    if (!this.asideOpen && !this.saying) { this.aside.src = SILENCE; this.aside.play().then(() => { this.asideOpen = true; }, () => {}); }
    if (this.elOpen || this.clip) return; this.el.src = SILENCE; const p = this.el.play(); if (p) p.then(() => { this.open = this.elOpen = true; }, () => {});
  }
  // Says one line outside the story, on a player of its own, so a paused story keeps its place. Resolves when it is over.
  async say(who, text) {
    this.hush(); const me = this.saying = { who, text }; this.prep(who, text); const c = await this.studio.get(this.key(who, text)); if (!c || this.saying !== me) return;
    const p = this.sound && await this.sound.line(c.blob, () => me.end()), ok = p && await this.sound.awake(); if (this.saying !== me) return;
    if (ok) { await new Promise(r => { me.end = r; me.p = p; me.dog = setTimeout(r, p.secs * 1000 + 4000); p.play(); }); clearTimeout(me.dog); return; }
    await new Promise(r => { me.end = r; this.aside.onended = this.aside.onerror = r; this.aside.src = c.url; this.aside.play().catch(r); });
  }
  hush() { const s = this.saying; this.saying = null; if (s && s.end) { s.p ? s.p.stop() : this.aside.pause(); s.end(); } }
  // Who is talking outside the story right now, and how far along, for moving mouths.
  asideNow() { const s = this.saying, a = this.aside; if (s && s.p) return s.p.on ? { who: s.who, text: s.text, k: s.p.at() / s.p.secs } : null; return s && s.end && !a.paused && !a.ended && a.duration > .2 ? { who: s.who, text: s.text, k: a.currentTime / a.duration } : null; }
  key(who, text) { return (who === 'guest' ? this.guest : who) + '|' + this.clean(text); }
  // Have a line recorded ahead of time.
  prep(who, text, mood, how) { if (text) { const t = this.clean(text); this.studio.ask(who === 'guest' ? this.guest : who, t, HOW[how] || TONE[mood] || TONE.happy); } }
  prepBeat(b) { if (b.line) this.prep(b.who, b.line, b.mood, b.t === 'do' ? '' : b.how); if (b.yay) this.prep(b.who, b.yay, 'excited'); if (b.t === 'ask') for (const c of b.choices) { this.prep(b.who, c.label + '?', 'thinking'); if (c.reply) this.prep(b.who, c.reply, c.ok ? 'excited' : 'silly'); } if (b.t === 'end') { this.prep('nova', b.answer); for (const n of b.next || []) this.prep('nova', n.q, 'thinking'); } }
  waiting(b) { return !!b.line && this.studio.pending(this.key(b.who, b.line)); }
  clean(s) { return String(s).replace(/[*_#<>{}\[\]\\]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 600); }
  // Queue a line early so there is no gap before it. started/done always settle.
  queue(who, text) {
    text = this.clean(text); const c = this.cast[who] || this.cast.guest, j = { id: 'l' + ++this.n, who, text, ms: 0, at: 0, live: false, est: Math.max(900, text.length * 66 / c.rate) };
    j.started = new Promise(r => j.go = () => { if (!j.began) { j.began = performance.now(); r(); } }); j.done = new Promise(r => j.end = v => { j.live = false; this.jobs.delete(j.id); j.go(); r(v); });
    this.jobs.set(j.id, j);
    if (!text) { j.end('ok'); return j; }
    if (!this.studio.get(this.key(who, text))) this.prep(who, text); // never planned for, so record it now rather than go quiet
    const clip = this.studio.get(this.key(who, text)), prev = this.last, ready = clip && this.sound && Promise.resolve(clip).then(c => c && this.sound.line(c.blob, () => j.over('ok'))); this.last = j; j.kind = clip ? 'clip' : 'live';
    if (!clip && !(prev && prev.kind === 'clip' && this.jobs.has(prev.id))) this.live(j);
    else (prev ? prev.done : Promise.resolve()).then(async () => {
      if (j.cut) return; const c = clip && await Promise.race([clip, new Promise(r => setTimeout(() => r(null), 9000))]); if (j.cut) return;
      if (!c || !await this.playClip(j, c, ready)) { if (!j.cut) { j.kind = 'live'; this.live(j); } }
    });
    return j;
  }
  async playClip(j, c, ready) {
    const el = this.el, p = await ready, ok = p && await this.sound.awake(); if (j.cut) return true; j.marks = c.marks; j.est = c.secs * 1000; this.clip = j;
    // A finished line stays up a moment, and a one-word line at least 1.2 seconds, so its words can be seen.
    const over = v => { el.onended = el.onerror = null; clearTimeout(j.dog); if (this.clip === j) this.clip = null; if (v === 'cut') { clearTimeout(j.t); return j.end(v); } j.t = setTimeout(() => j.end(v), Math.max(250, 1200 - j.est)); };
    const guard = () => { j.dog = setTimeout(() => this.held ? guard() : over('ok'), j.est + 4000); }; j.over = over;
    if (ok) { j.p = p; j.fin = v => { p.stop(); over(v); }; this.open = j.live = true; if (!this.held) p.play(); j.go(); guard(); return true; }
    j.fin = v => { if (v === 'cut') el.pause(); over(v); };
    el.onended = () => over('ok'); el.onerror = () => over('ok'); el.src = c.url;
    try { await el.play(); } catch (e) { if (j.cut) return true; el.onended = el.onerror = null; j.fin = null; if (this.clip === j) this.clip = null; return false; }
    if (j.cut) { if (!this.clip) el.pause(); return true; }
    this.open = this.elOpen = true; j.live = true; j.go(); if (this.held) el.pause(); guard();
    return true;
  }
  live(j) {
    const { text, who } = j, c = this.cast[who] || this.cast.guest;
    if (this.mode === 'claude') {
      let p; try { p = this.t.add([{ text, voice: c.voice, rate: c.rate, language: 'en', id: j.id }]); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(() => j.end('ok'), e => { if (j.cut) return j.end('cut'); if (e && e.code === 'viewer_stopped') return j.end('cut'); this.fall(e); this.local(j); });
      j.dog = setTimeout(() => { if (!j.began && !j.cut && ![...this.jobs.values()].some(x => x.live)) { this.fall({ code: 'slow' }); this.local(j); } }, 14000);
    } else this.local(j);
    return j;
  }
  fall(e) { if (this.mode === 'claude') { this.why = e && e.code; this.mode = 'device'; } }
  local(j) { // one at a time, in order
    this.chain = (this.chain || Promise.resolve()).then(() => new Promise(next => {
      if (j.cut) { j.end('cut'); return next(); }
      const fin = v => { clearTimeout(j.t); if (!this.jobs.has(j.id)) return next(); j.end(v); next(); }; j.fin = fin;
      const S = window.speechSynthesis, voices = S ? S.getVoices().filter(v => /^en/i.test(v.lang)) : [];
      j.live = true; j.ms = 0;
      if (!voices.length || this.quiet) { j.go(); const run = () => { j.t = setTimeout(() => this.held ? run() : fin('ok'), j.est); }; return run(); }
      const u = new SpeechSynthesisUtterance(j.text), good = voices.filter(v => /samantha|karen|daniel|moira|tessa|google us|google uk|enhanced|premium|natural/i.test(v.name)), pool = good.length ? good : voices;
      u.voice = pool[{ nova: 0, bolt: 1, pip: 2, guest: 3 }[j.who] % pool.length]; u.pitch = this.pitch[j.who] || 1; u.rate = (this.cast[j.who] || {}).rate || 1; u.lang = u.voice.lang;
      u.onstart = () => j.go(); u.onend = () => fin('ok'); u.onerror = () => { j.go(); j.t = setTimeout(() => fin('ok'), j.est); };
      j.t = setTimeout(() => { if (!j.began) { j.go(); j.t = setTimeout(() => fin('ok'), j.est); } }, 3000); this.utter = u; S.speak(u);
    }));
  }
  stop() { this.last = null; for (const j of [...this.jobs.values()]) { j.cut = true; clearTimeout(j.dog); clearTimeout(j.t); } if (this.t) try { this.t.stop(); } catch (e) {} if (window.speechSynthesis) speechSynthesis.cancel(); for (const j of [...this.jobs.values()]) j.fin ? j.fin('cut') : j.end('cut'); this.el.pause(); }
  hold(on) { this.held = on; if (this.clip && this.clip.p) on ? this.clip.p.pause() : this.clip.p.play(); else if (this.clip) { on ? this.el.pause() : this.el.play().catch(() => {}); } try { if (this.mode === 'claude') on ? this.t.pause() : this.t.resume(); else if (window.speechSynthesis) on ? speechSynthesis.pause() : speechSynthesis.resume(); } catch (e) {} }
  // how far through the line we are, 0..1, plus a mouth shape for the letter being said
  progress(j) { if (!j.began) return 0;
    if (j.marks) { const t = j.p ? j.p.at() : this.el.currentTime; let k = 0; j.shut = true; for (const [a, b, p, q] of j.marks) { if (t >= b) { k = q; continue; } if (t >= a) { k = p + (q - p) * (t - a) / (b - a); j.shut = false; } break; } return k; }
    const now = performance.now(); if (this.held) return j.pp || 0; j.clock = (j.clock || 0) + Math.min(90, now - (j.last || now)); j.last = now; const ms = this.mode === 'claude' && j.at ? j.ms + Math.min(400, now - j.at) : j.clock; return j.pp = clamp(ms / j.est, 0, 1); }
  static mouth(text, p) { const c = (text[Math.floor(p * text.length)] || ' ').toLowerCase(); return 'a'.includes(c) ? 1 : 'eiy'.includes(c) ? .62 : 'ouwq'.includes(c) ? -.8 : 'mbp'.includes(c) ? 0 : /[\s.,!?]/.test(c) ? .05 : 'fv'.includes(c) ? .16 : .34; }
}
// a tenth of a second of nothing
const SILENCE = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
