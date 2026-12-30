// The recording studio: ElevenLabs voices, made through the viewer's own ElevenLabs connector.
// A line is asked for early, waited for in the background, then fetched as a small MP3 and played by voice.js.
const STUDIO = 'Elevenlabs MCP';
const CAST_VOICES = {
  nova: 'rRiIQLylyhtZZrjx61F1', bolt: '2f1b6Q2ICKpLzWrEEYVE', pip: 'cN9lACJjByQco3FyvGzE',
  granny: 'xIzR6egd3S3LJZbVW0c1', grandpa: 'MKlLqCItoCkvdhrxgtLv', loud: 'IvUJKFyjVb5hItY9dJAT', quirky: 'RDSy0QN68yhrjuOgqzQ4',
  bold: 'y5LC9pxhb6k0W8IrQUXS', bubbly: 'ocZQ262SsZb9RIxcQBOj', showman: 'dHd5gvgSOzSfduK4CvEg',
};
const GUEST_VOICES = ['granny', 'grandpa', 'loud', 'quirky', 'bold', 'bubbly', 'showman'];
const HOW = { giggles: 'giggles', laughs: 'laughs', whispers: 'whispers', gasps: 'gasps', sighs: 'sighs', sings: 'singing', slowly: 'slowly', shouts: 'shouting' };
const TONE = { happy: 'warmly', excited: 'excited', thinking: 'curious', surprised: 'surprised', explaining: 'warmly', silly: 'mischievously', shy: 'softly', worried: 'nervous', proud: 'proudly', grumpy: 'annoyed' };

const NO = ['server_not_found', 'not_in_manifest', 'not_granted', 'approval_required', 'cancelled', 'consent_required', 'needs_auth', 'blocked_by_policy', 'capability_disabled', 'capability_removed', 'self_only', 'no_key', 'not_set_up', 'voice_key', 'voice_credit'];

// A recording ready to play: the sound itself for the main player, and an address for the stand-in one.
const clipOf = (blob, more) => ({ blob, url: URL.createObjectURL(blob), ...more });
class Studio {
  constructor() { this.clips = new Map(); this.queue = []; this.busy = 0; this.waiting = new Map(); this.ready = []; this.misses = 0; this.made = 0; 
    const all = fetch('voices.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
    for (const k in CLIPS) { const [at, size, secs, marks] = CLIPS[k], p = all.then(b => { const c = b && clipOf(new Blob([b.slice(at, at + size)], { type: 'audio/mpeg' }), { secs, marks }); if (c) this.clips.set(k, c); else this.clips.delete(k); return c; }); this.clips.set(k, p); }
  }
  open(mcp) { this.mcp = mcp; }
  openDirect(speak) { this.direct = speak; }                               // on our own website: one call per line, answered with the sound
  get on() { return !!(this.mcp || this.direct) && !this.off && this.wanted !== false; }
  get(key) { return this.clips.get(key) || null; }                       // a clip, a promise of one, or null
  pending(key) { return this.clips.get(key) instanceof Promise; }
  // Ask for a line. Never asks twice for the same one, because each ask costs credits.
  ask(voice, text, tone) {
    const key = voice + '|' + text; if (!text || !this.on || !CAST_VOICES[voice] || this.clips.has(key)) return;
    const job = { key, voice, text, tone }, p = new Promise(r => job.done = c => { if (c) this.clips.set(key, c); else this.clips.delete(key); r(c); });
    this.clips.set(key, p); this.queue.push(job); this.pump();
  }
  forget() { this.queue.splice(0).forEach(j => j.done(null)); }          // drop lines nobody has started on
  async call(tool, input) {
    const r = await this.mcp.callTool(STUDIO, tool, input, { cache: false }); let p = r && r.payload;
    if (typeof p === 'string') try { p = JSON.parse(p); } catch (e) {} 
    if (!p || typeof p !== 'object') { const t = ((r && r.content) || []).find(c => c.type === 'text'); try { p = JSON.parse(t.text); } catch (e) { p = null; } }
    if (!p) throw { code: 'odd_answer' }; return p;
  }
  fail(e) {
    const code = e && e.code || 'failed'; this.why = code; this.misses++;
    if (NO.includes(code) || code === 'server_not_connected' || this.misses > 3) { this.off = true; this.forget(); }
    this.onChange && this.onChange();
  }
  newShow() { this.misses = 0; this.flow = null; if (!NO.includes(this.why)) this.off = false; } // a refusal sticks until the page is reloaded
  async pump() {
    if (this.direct) { while (this.queue.length && this.busy < 4) { this.busy++; this.recordDirect(this.queue.shift()).finally(() => { this.busy--; this.pump(); }); } return; }
    if (!this.flow && this.queue.length) this.flow = this.call('creative_create_flow', { name: 'Wunderbots episode' }).then(p => p.flow_id, e => { this.fail(e); this.flow = null; return null; });
    const flow = await this.flow; if (!flow) { this.forget(); return; }
    while (this.queue.length && this.busy < 4) { this.busy++; this.record(this.queue.shift(), flow).finally(() => { this.busy--; if (this.queue.length) this.pump(); }); }
  }
  async recordDirect(job) {
    try {
      const go = () => this.direct(job.voice, job.text, job.tone), r = await go().catch(async e => { if (NO.includes(e && e.code)) throw e; await new Promise(f => setTimeout(f, 700)); return go(); }), b = new Blob([Uint8Array.from(atob(r.audio), c => c.charCodeAt(0))], { type: 'audio/mpeg' }), last = (r.words || []).at(-1), secs = r.secs || last && last.end || 2;
      const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); this.made++; keep(id, b); job.done(clipOf(b, { secs, marks: marksOf(job.text, r.words, secs), id, flow: 'website' }));
    } catch (e) { this.fail(e); job.done(null); }
  }
  async record(job, flow) {
    try {
      const p = await this.call('creative_generate_speech', { flow_id: flow, model_id: 'eleven_v4', voice_id: CAST_VOICES[job.voice], generations_count: 1, prompt: (job.tone ? `[${job.tone}] ` : '') + job.text });
      const r = (p.results || [])[0] || {}, id = Object.keys(r.credit_costs || {})[0]; if (!r.session_id || r.success === false) throw { code: 'refused' };
      this.made++; Object.assign(job, { flow, id, session: r.session_id, since: Date.now() }); this.waiting.set(r.session_id, job); this.watch();
    } catch (e) { this.fail(e); job.done(null); }
  }
  async watch() { // one loop looks after every line being recorded
    if (this.watching) return; this.watching = true; const nap = ms => new Promise(r => setTimeout(r, ms));
    await nap(2200);
    while (this.waiting.size) {
      const by = {}; for (const j of this.waiting.values()) (by[j.flow] = by[j.flow] || []).push(j);
      for (const flow in by) { const jobs = by[flow].slice(0, 8);
        try {
          const p = await this.call('creative_get_flow_run_status', { flow_id: flow, session_ids: jobs.map(j => j.session) });
          for (const j of jobs) {
            const said = '[' + j.tone + '] ' + j.text, g = (p.generations || []).find(g => j.id ? g.id === j.id : g.prompt && said.startsWith(g.prompt)); if (!g) continue; j.id = g.id;
            if (g.status === 'completed') { this.waiting.delete(j.session); const m = (p.media || []).find(m => m.generation_id === g.id); j.words = m && m.words; j.secs = g.duration_secs; this.ready.push(j); }
            else if (/fail|error|cancel/.test(g.status)) { this.waiting.delete(j.session); this.fail({ code: 'refused' }); j.done(null); }
          }
        } catch (e) { this.fail(e); }
        for (const j of jobs) if (this.waiting.has(j.session) && (this.off || Date.now() - j.since > 60000)) { this.waiting.delete(j.session); j.done(null); }
      }
      this.collect(); if (this.waiting.size) await nap(1500);
    }
    this.watching = false;
  }
  // The page cannot load files from other sites, so ElevenLabs shrinks each clip and hands it back as text.
  async collect() {
    if (this.collecting) return; this.collecting = true;
    while (this.ready.length) {
      const flow = this.ready[0].flow, jobs = this.ready.filter(j => j.flow === flow).slice(0, 6); this.ready = this.ready.filter(j => !jobs.includes(j));
      try { const got = await this.fetchClips(flow, jobs.map(j => j.id)); jobs.forEach((j, i) => { const b = got[i]; if (b) keep(j.id, b); j.done(b ? clipOf(b, { secs: j.secs || 2, marks: marksOf(j.text, j.words, j.secs || 2), id: j.id, flow }) : null); }); }
      catch (e) { this.fail(e); jobs.forEach(j => j.done(null)); }
    }
    this.collecting = false;
  }
  async fetchClips(flow, ids) {
    let p = await this.call('creative_execute_sandbox', { description: 'Shrink Wunderbots lines for the iPad', flow_id: flow, wait_seconds: 40, inputs: ids.map((id, i) => ({ generation_id: id, filename: `l${i}.mp3` })),
      command: `for i in $(seq 0 ${ids.length - 1}); do ffmpeg -v error -y -i in/l$i.mp3 -map 0:a -map_metadata -1 -af loudnorm=I=-16:TP=-1.5 -ac 1 -ar 24000 -b:a 48k "$TMP/o$i.mp3" && echo "$i $(base64 -w0 "$TMP/o$i.mp3")"; done` });
    if (p.status === 'running') p = await this.call('creative_get_sandbox_run', { flow_id: flow, run_id: p.run_id, wait_seconds: 40 });
    const out = []; for (const l of String(p.stdout || '').split('\n')) { const m = /^(\d+) ([A-Za-z0-9+/=]+)$/.exec(l.trim()); if (m) out[+m[1]] = new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: 'audio/mpeg' }); }
    if (!out.length) throw { code: 'no_audio' }; return out;
  }
  // What to remember about an episode so it replays in the same voices without recording again.
  notes(keys) { const o = {}; for (const k of keys) { const c = this.clips.get(k); if (c && c.id) o[k] = [c.id, c.flow, c.secs, c.marks]; } return o; }
  // far away recordings come from sounds() when there is one, so they are never paid for twice.
  async recall(notes, sounds) {
    const need = []; for (const k in notes || {}) { if (this.clips.has(k)) continue; const [id, flow, secs, marks] = notes[k]; const n = { k, id, flow, secs, marks }; this.clips.set(k, new Promise(r => n.done = c => { if (c) this.clips.set(k, c); else this.clips.delete(k); r(c); })); need.push(n); }
    const give = (n, b) => n.done(b ? clipOf(b, { secs: n.secs, marks: n.marks, id: n.id, flow: n.flow }) : null), far = [];
    for (const n of need) { const b = await kept(n.id); if (b) give(n, b); else far.push(n); }
    if (far.length && sounds) { const got = await sounds().catch(() => new Map()); for (const n of far.splice(0)) { const b = got.get(n.id); if (b) { keep(n.id, b); give(n, b); } else far.push(n); } }
    if (this.direct && this.on) { for (const n of far.splice(0)) { const at = n.k.indexOf('|'); this.queue.push({ key: n.k, voice: n.k.slice(0, at), text: n.k.slice(at + 1), tone: 'warmly', done: n.done }); } this.pump(); } // the device threw the recordings away, so make them again
    while (far.length) { const flow = far[0].flow, set = far.filter(n => n.flow === flow).slice(0, 8); for (const n of set) far.splice(far.indexOf(n), 1); if (!this.on) { set.forEach(n => give(n)); continue; }
      try { const got = await this.fetchClips(flow, set.map(n => n.id)); set.forEach((n, i) => { if (got[i]) keep(n.id, got[i]); give(n, got[i]); }); } catch (e) { this.fail(e); set.forEach(n => give(n)); } }
  }
}
// Word timings from ElevenLabs, matched to places in the caption: [[from, to, progress, progress], ...]
function marksOf(text, words, secs) {
  const m = [], low = text.toLowerCase(); let at = 0, tag = false;
  for (const w of words || []) { const t = String(w.text || ''); if (t.startsWith('[')) tag = true; if (tag) { if (t.endsWith(']')) tag = false; continue; } const k = low.indexOf(t.toLowerCase(), at); if (k < 0 || !(w.end > w.start)) continue; at = k + t.length; m.push([w.start, w.end, k / text.length, at / text.length]); }
  return m.length ? m.slice(0, 80) : [[.05, Math.max(.2, secs - .1), 0, 1]];
}
// Clips also stay on this device, so replays start at once.
const shelfDB = new Promise(r => { try { const q = indexedDB.open('wunderbots', 1); q.onupgradeneeded = () => q.result.createObjectStore('clips'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch (e) { r(null); } });
const keep = (id, blob) => shelfDB.then(d => { try { d && d.transaction('clips', 'readwrite').objectStore('clips').put(blob, id); } catch (e) {} });
const kept = id => shelfDB.then(d => new Promise(r => { if (!d) return r(null); try { const q = d.transaction('clips').objectStore('clips').get(id); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); } catch (e) { r(null); } }));
