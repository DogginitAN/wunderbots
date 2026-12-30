// Recorded sound effects and tunes. If a recording is missing or still loading, small synthesised stand-ins play instead.
// audio/effects.mp3 holds every effect in one file: [start, length] in seconds.
const EFFECTS = {"boing": [0.1, 0.491], "pop": [0.741, 0.089], "ding": [0.98, 0.863], "whoosh": [1.993, 0.582], "sparkle": [2.725, 0.925], "rumble": [3.799, 1.315], "splat": [5.265, 0.221], "boom": [5.636, 0.787], "uhoh": [6.573, 0.97], "tada": [7.693, 1.132], "dig": [8.975, 1.372], "splash": [10.497, 1.156], "flap": [11.803, 1.195], "munch": [13.148, 1.4], "feet": [14.698, 1.575], "snore": [16.423, 1.705]};
// Each tune repeats between these two points, so it never audibly ends.
const LOOPS = {"talk": [0.1, 30.1285], "dream": [0.1, 27.3555], "ride": [0.1, 16.1175], "party": [0.1, 15.5909]};
const DREAMY = ['space', 'ocean', 'body', 'snow', 'sky'];
// What a character's action sounds like when the script does not say: [effect, seconds after it starts].
const ACT_SOUND = { pounce: ['whoosh', .8], run: ['feet', 0], hop: ['boing', 0], jump: ['boing', 0], dig: ['dig', 0], swim: ['splash', .1], fly: ['flap', .1], eat: ['munch', 0], sleep: ['snore', .3], spin: ['whoosh', 0], flip: ['whoosh', 0], roll: ['feet', 0], throw: ['whoosh', .5], blow: ['whoosh', .6], stomp: ['boom', .1], fall: ['boom', .45] };
class Sound {
  constructor() { this.on = true; this.files = {}; this.ready = {}; this.spots = {}; if (typeof document !== 'undefined') for (const n of ['effects', 'theme', 'talk']) this.load(n); }
  // Music and effects follow the volume buttons, as the voices already do, instead of going quiet in Silent Mode. Not while the microphone is on: it needs the usual setting.
  loud(on) { const t = on ? 'playback' : 'auto'; try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) {} this.rouse(); } // only when it changes: every setting of it can interrupt what is playing
  // The iPad stops all sound for a call, for Siri and sometimes after the microphone. Start again as soon as it lets us.
  rouse() { if (this.ac && this.ac.state !== 'running' && !document.hidden) this.ac.resume().catch(() => {}); }
  wake() { if (!this.ears) this.loud(true); if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.ac = new A(); } catch (e) { return; } this.out = this.ac.createGain(); this.ac.onstatechange = () => this.rouse(); document.addEventListener('visibilitychange', () => this.rouse());
    // A voice, a tune and a bang together can be louder than the speaker can take, which crackles. This holds back only those peaks.
    const lid = this.ac.createDynamicsCompressor(); lid.threshold.value = -4; lid.knee.value = 0; lid.ratio.value = 20; lid.attack.value = .002; lid.release.value = .12; this.out.connect(lid).connect(this.ac.destination);
    this.tunes = this.ac.createGain(); this.tunes.connect(this.out); this.band = this.ac.createGain(); this.band.gain.value = 0; this.band.connect(this.tunes); for (const n of ['effects', 'theme', 'talk', 'ride', 'dream', 'party']) this.tune(n); } this.rouse(); }
  mute(m) { this.on = !m; if (this.out) this.out.gain.value = m ? 0 : 1; }
  tone(f0, f1, dur, type = 'sine', vol = .16, at = 0, bus) { const a = this.ac; if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus || this.out); o.start(t); o.stop(t + dur + .03); }
  noise(dur, f0, f1, vol = .16, at = 0) { const a = this.ac; if (!a) return; const n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at; s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t); }
  play(n, vol = .85, at = 0) {
    if (!this.ac || this.ears) return; // the microphone would hear it
    const b = this.ready.effects, e = EFFECTS[n];
    if (b && e) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; g.gain.value = vol; s.playbackRate.value = .95 + Math.random() * .1; s.connect(g).connect(this.out); s.start(this.ac.currentTime + at, e[0], e[1]); return; }
    ({ boing: () => { this.tone(180, 520, .16, 'triangle', .2); this.tone(520, 210, .3, 'triangle', .16, .15); }, pop: () => this.tone(320, 900, .09, 'sine', .2), ding: () => [784, 988, 1319].forEach((f, i) => this.tone(f, f, .5, 'triangle', .12, i * .09)), whoosh: () => this.noise(.7, 300, 2600, .3), sparkle: () => [1319, 1568, 2093, 2637].forEach((f, i) => this.tone(f, f, .28, 'sine', .07, i * .06)), rumble: () => { this.noise(1.3, 90, 60, .9); this.tone(58, 40, 1.2, 'sawtooth', .1); }, splat: () => { this.noise(.18, 900, 200, .4); this.tone(240, 70, .2, 'sine', .22); }, boom: () => { this.noise(.7, 240, 50, .8); this.tone(130, 32, .7, 'sine', .4); }, uhoh: () => { this.tone(392, 380, .2, 'triangle', .14); this.tone(311, 300, .34, 'triangle', .14, .22); }, tada: () => [[523, 0], [523, .13], [523, .26], [784, .4], [1047, .4]].forEach(([f, t]) => this.tone(f, f, t > .3 ? .9 : .14, 'triangle', .13, t)) }[n] || (() => {}))();
  }
  // Fetch the recordings early, and decode them once sound is allowed.
  load(n) { return this.files[n] || (this.files[n] = fetch('audio/' + n + '.mp3').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(() => { delete this.files[n]; return null; })); }
  async tune(n) { if (!this.ready[n]) { const b = await this.load(n); if (!b || !this.ac) return null; if (!this.ready[n]) this.ready[n] = await new Promise(r => this.ac.decodeAudioData(b.slice(0), r, () => r(null))).catch(() => null); } return this.ready[n]; }
  // One spoken line, ready to play: { play, pause, stop, at, secs }. Voices share the music's player. On an iPad a separate
  // player for every line made the sound system start up again each time somebody spoke, which chopped up the music.
  async line(blob, end) {
    if (!this.ac || !blob) return null; let b; try { const raw = await blob.arrayBuffer(); b = await new Promise((r, no) => { const p = this.ac.decodeAudioData(raw, r, no); if (p) p.catch(() => {}); }); } catch (e) { return null; }
    let s = null, g, from = 0, t0 = 0; const a = this.ac, out = this.out, at = () => s ? clamp(a.currentTime - t0, 0, b.duration) : from;
    const pause = () => { if (!s) return; from = at(); const old = s, t = a.currentTime; s = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .02); try { old.stop(t + .12); } catch (e) {} }; // a short fade, because a hard stop clicks
    return { secs: b.duration, at, pause, stop: pause, get on() { return !!s; }, play() { if (s) return; const me = s = a.createBufferSource(), t = a.currentTime + .01; g = a.createGain(); g.gain.setValueAtTime(from ? 0 : 1, t); if (from) g.gain.linearRampToValueAtTime(1, t + .03); s.buffer = b; s.connect(g).connect(out); s.onended = () => { if (s !== me) return; s = null; from = b.duration; end(); }; t0 = t - from; s.start(t, from); } };
  }
  // Is there a player that can be heard right now? Gives a sleeping one a moment to wake up.
  async awake() { if (!this.ac || !navigator.audioSession && /iP(ad|hone)|Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return false; /* an older iPad would lose the voices in Silent Mode */ if (this.ac.state !== 'running') { this.rouse(); await Promise.race([new Promise(r => { const f = () => { if (this.ac.state === 'running') { this.ac.removeEventListener('statechange', f); r(); } }; this.ac.addEventListener('statechange', f); }), new Promise(r => setTimeout(r, 400))]); } return this.ac.state === 'running'; }
  // level 0 off, 1 under talking, 2 dance party. The place picks the tune.
  music(level, place) { this.level = level; if (level) this.rest(false); if (place) { this.place = place; this.key = (PLACES[place] || {}).key || 0; } this.want(!level ? null : level === 2 ? 'party' : DREAMY.includes(this.place) ? 'dream' : 'talk'); }
  async theme() { this.rest(false); const sung = await Promise.race([this.want('theme', true), new Promise(r => setTimeout(r, 2500))]); if (!sung && !this.now) this.name = ''; return sung; } // too late is not at all: the song must not start halfway through the titles
  // Paused: the tune fades out where it is and comes back in the same place, instead of starting over.
  rest(on) { if (this.tunes && on !== this.still) this.tunes.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, on ? .1 : .3); this.still = on; }
  ride() { this.level = 1; this.want('ride'); }
  volume() { return this.name === 'theme' ? .95 : (this.low ? { party: .3, ride: .22 }[this.name] || .18 : { party: .75, ride: .45 }[this.name] || .32); }
  // Down when somebody talks, and it stays down between lines: coming back up in every short gap sounded as if the music kept being cut off.
  // Only a real pause, a few seconds long, brings it back, and slowly.
  duck(talking, dt) { this.gap = talking ? 0 : (this.gap || 0) + dt; const low = talking || !!this.low && this.gap < 2.4; if (low === this.low) return; this.low = low; if (this.now) this.now.g.gain.setTargetAtTime(this.volume(), this.ac.currentTime, low ? .15 : .8); }
  async want(n, once) {
    if (this.name === n) return; this.name = n; const old = this.now; this.now = null; if (!this.ac) return;
    const t = this.ac.currentTime; if (old) { if (LOOPS[old.n]) this.spots[old.n] = (t - old.t0) % (LOOPS[old.n][1] - LOOPS[old.n][0]); old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, .22); try { old.s.stop(t + 1.4); } catch (e) {} }
    this.band.gain.setTargetAtTime(0, t, .2); if (!n) return this.vamp(false);
    const b = await this.tune(n); if (this.name !== n || this.now) return; if (!b) { if (!once) this.vamp(true); return; }
    this.vamp(false); const s = this.ac.createBufferSource(), g = this.ac.createGain(), at = this.ac.currentTime; s.buffer = b; g.gain.setValueAtTime(once ? this.volume() : 0, at); if (!once) g.gain.setTargetAtTime(this.volume(), at, .3);
    if (!once && LOOPS[n]) { s.loop = true; [s.loopStart, s.loopEnd] = LOOPS[n]; } s.connect(g).connect(this.out); const spot = once ? 0 : this.spots[n] || 0; s.start(at, once ? 0 : LOOPS[n][0] + spot); this.now = { s, g, n, t0: at - spot }; return true; // a tune that comes back carries on where it was
  }
  // The stand-in band: a bouncy pentatonic vamp.
  vamp(on) { if (on) this.band.gain.setTargetAtTime(this.level === 2 ? .62 : .16, this.ac.currentTime, .5); if (!this.tick && on) { this.next = this.ac.currentTime + .05; this.step = 0; this.tick = setInterval(() => this.schedule(), 60); } if (!on && this.tick) { clearInterval(this.tick); this.tick = null; } }
  schedule() { const a = this.ac; while (this.next < a.currentTime + .2) { const s = this.step++, at = Math.max(0, this.next - a.currentTime), root = 261.63 * Math.pow(2, this.key / 12), n = x => root * Math.pow(2, x / 12), chord = [0, -3, 5, 7][(s >> 4) % 4], tune = [0, null, 4, 7, null, 9, 7, null, 12, null, 9, 7, 4, null, 2, null][s % 16];
    if (tune !== null) this.tone(n(tune + (chord === 5 ? 5 : 0)), n(tune + (chord === 5 ? 5 : 0)), .24, 'triangle', .16, at, this.band); if (s % 4 === 0) this.tone(n(chord - 24), n(chord - 24), .28, 'sine', .4, at, this.band); if (s % 4 === 2) { this.tone(n(chord), n(chord), .1, 'square', .035, at, this.band); this.tone(n(chord + 4), n(chord + 4), .1, 'square', .03, at, this.band); } this.next += this.level === 2 ? .125 : .15; } }
}
