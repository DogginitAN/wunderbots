// Voices. Uses Claude's voices when the page has them, then the device's own, then silent captions.
class Voice {
  constructor() {
    this.cast = { nova: { voice: 'airy', rate: 1.05 }, bolt: { voice: 'rounded', rate: 1.16 }, pip: { voice: 'glassy', rate: .96 }, guest: { voice: 'buttery', rate: 1 } };
    this.pitch = { nova: 1.35, bolt: .95, pip: 1.75, guest: .75 }; this.jobs = new Map(); this.mode = 'device'; this.n = 0;
  }
  setClaude(t) {
    if (!t) return; this.t = t; this.mode = 'claude';
    t.onLine(({ id }) => { for (const j of this.jobs.values()) j.live = false; const j = this.jobs.get(id); if (j) { j.live = true; j.ms = 0; j.go(); } });
    t.onPosition(({ ms }) => { for (const j of this.jobs.values()) if (j.live) { j.ms = ms; j.at = performance.now(); } });
  }
  clean(s) { return String(s).replace(/[*_#<>{}\[\]\\]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 600); }
  // Queue a line early so there is no gap before it. started/done always settle.
  queue(who, text) {
    text = this.clean(text); const c = this.cast[who] || this.cast.guest, j = { id: 'l' + ++this.n, who, text, ms: 0, at: 0, live: false, est: Math.max(900, text.length * 66 / c.rate) };
    j.started = new Promise(r => j.go = () => { if (!j.began) { j.began = performance.now(); r(); } }); j.done = new Promise(r => j.end = v => { j.live = false; this.jobs.delete(j.id); j.go(); r(v); });
    this.jobs.set(j.id, j);
    if (!text) { j.end('ok'); return j; }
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
  stop() { for (const j of [...this.jobs.values()]) { j.cut = true; clearTimeout(j.dog); clearTimeout(j.t); } if (this.t) try { this.t.stop(); } catch (e) {} if (window.speechSynthesis) speechSynthesis.cancel(); for (const j of [...this.jobs.values()]) j.fin ? j.fin('cut') : j.end('cut'); }
  hold(on) { this.held = on; try { if (this.mode === 'claude') on ? this.t.pause() : this.t.resume(); else if (window.speechSynthesis) on ? speechSynthesis.pause() : speechSynthesis.resume(); } catch (e) {} }
  // how far through the line we are, 0..1, plus a mouth shape for the letter being said
  progress(j) { if (!j.began) return 0; const now = performance.now(); if (this.held) return j.pp || 0; j.clock = (j.clock || 0) + Math.min(90, now - (j.last || now)); j.last = now; const ms = this.mode === 'claude' && j.at ? j.ms + Math.min(400, now - j.at) : j.clock; return j.pp = clamp(ms / j.est, 0, 1); }
  static mouth(text, p) { const c = (text[Math.floor(p * text.length)] || ' ').toLowerCase(); return 'a'.includes(c) ? 1 : 'eiy'.includes(c) ? .62 : 'ouwq'.includes(c) ? -.8 : 'mbp'.includes(c) ? 0 : /[\s.,!?]/.test(c) ? .05 : 'fv'.includes(c) ? .16 : .34; }
}
