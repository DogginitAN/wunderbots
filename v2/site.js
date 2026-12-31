// When Wunderbots runs on its own website instead of inside Claude, this stands in for what Claude's page provides:
// stories come from /api/story, voices from /api/speak, the microphone from /api/hear, and the shelf lives on this device and in /api/shelf.
const SITE = window.claude || !/^https?:$/.test(location.protocol) ? null : (() => {
  // The private link is ?for=KEY. It stays in the address so "Add to Home Screen" keeps it.
  let key = new URLSearchParams(location.search).get('for'); try { if (key) localStorage.setItem('wb-key', key); else key = localStorage.getItem('wb-key'); } catch (e) {}
  const call = async (path, init = {}) => {
    let r; try { r = await fetch('/api/' + path, { ...init, headers: { ...init.headers, 'x-wb-key': key || '' } }); } catch (e) { throw { code: init.signal && init.signal.aborted ? 'aborted' : 'offline' }; }
    if (r.ok) return r; let code = 'failed'; try { code = (await r.json()).code || code; } catch (e) {} throw { code };
  };
  const post = (path, data, init) => call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), ...init });
  const greet = () => call('hello').then(r => r.json()).catch(e => ({ code: e.code })); let hello = greet();

  const sample = async (_, { signal, onText, ask }) => {
    const r = await post('story', ask, { signal }), rd = r.body.getReader(), dec = new TextDecoder(); let text = '';
    for (;;) { let x; try { x = await rd.read(); } catch (e) { throw { code: signal.aborted ? 'aborted' : 'offline' }; } text += dec.decode(x.value || new Uint8Array(), { stream: !x.done }); if (x.done) return { text }; onText({ text }); }
  };

  // Saved stories, kept in this browser
  const open = new Promise(r => { try { const q = indexedDB.open('wunderbots-shelf', 1); q.onupgradeneeded = () => q.result.createObjectStore('stories'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch (e) { r(null); } });
  const act = (mode, f) => open.then(d => new Promise((yes, no) => { if (!d) return no({ code: 'no_storage' }); const t = d.transaction('stories', mode), q = f(t.objectStore('stories')); t.oncomplete = () => yes(q && q.result); t.onerror = t.onabort = () => no({ code: 'no_storage' }); }));
  const local = async () => { try { const [keys, vals] = await Promise.all([act('readonly', s => s.getAllKeys()), act('readonly', s => s.getAll())]); return new Map(keys.map((id, i) => [id, vals[i]])); } catch (e) { return new Map(); } };
  let tell = null, online = null; const list = async () => { const all = await local(); if (online) for (const c of online.stories) if (!all.has(c.id)) all.set(c.id, { ...c, away: true }); if (tell) tell({ docs: [...all].map(([id, v]) => ({ id, data: () => v })) }); };
  const shelf = { onSnapshot(f) { tell = f; list().then(sync); }, doc: id => ({
    set: v => act('readwrite', s => s.put(v, id)).then(list).then(() => { sync(); }),
    delete: async () => { if (online && online.stories.some(c => c.id === id)) { await call('shelf?id=' + id, { method: 'DELETE' }); online.stories = online.stories.filter(c => c.id !== id); online.gone.push(id); } await act('readwrite', s => s.delete(id)).catch(() => {}); return list(); },
    update: async v => { const old = await act('readonly', s => s.get(id)); if (old) await act('readwrite', s => s.put({ ...old, ...v }, id)).then(list).then(() => { sync(); }); } }) };

  // The shelf online. Stories made here are copied up, stories made on another device show up here and are fetched when somebody wants to watch.
  let syncing = null, again = false, stale = true;
  function sync() { if (syncing) { again = true; return syncing; } return syncing = (async () => { do { again = false; await syncOnce(); } while (again); })().catch(() => {}).finally(() => { syncing = null; }); }
  async function syncOnce() {
    if (stale) { const h = await hello; if (!h.shelf) return; online = await (await call('shelf')).json(); stale = false; }
    for (const id of online.gone) await act('readwrite', s => s.delete(id)).catch(() => {}); // removed on another device
    await list();
    for (const [id, v] of await local()) {
      const up = online.stories.find(c => c.id === id); if (up && ((up.rev || 0) > (v.rev || 0) || up.clips > Object.keys(JSON.parse(v.audio || '{}')).length)) { await bring(id); await list(); continue; } if (online.gone.includes(id) || up && v.sent === v.audio.length) continue;
      const sent = await send(id, v, up); if (sent) { const now = await act('readonly', s => s.get(id)); if (now) await act('readwrite', s => s.put({ ...now, sent: v.audio.length }, id)); } // it may have gained recordings meanwhile
    }
  }
  // A story goes up as one file of lines and pictures, and its recordings packed end to end. The spoken title travels with the story so it can be heard at once.
  const b64 = async b => { let s = ''; for (const c of new Uint8Array(await b.arrayBuffer())) s += String.fromCharCode(c); return btoa(s); };
  // Files already online are never changed, only added to, so a half-finished upload cannot spoil a story.
  async function send(id, v, up) {
    const notes = JSON.parse(v.audio || '{}'), had = up ? await fetched(id) : { where: {}, bits: {}, packs: 0 }, where = { ...had.where }, bits = { ...had.bits }, packs = []; let size = 0, fresh = 0;
    for (const k in notes) {
      const clip = notes[k][0]; if (where[clip] || bits[clip]) continue; const b = await kept(clip); if (!b) continue; fresh++;
      if (k === v.titleKey) { bits[clip] = await b64(b); continue; }
      if (!packs.length || size + b.size > 3.5e6) { packs.push([]); size = 0; } where[clip] = [had.packs + packs.length, size, b.size]; packs.at(-1).push(b); size += b.size;
    }
    if (up && !fresh) return true;
    const put = (q, body) => call('shelf?id=' + id + q, { method: 'PUT', body }), cover = v.cover || coverOf(JSON.parse(v.beats)), count = had.packs + packs.length, clips = Object.keys(where).length + Object.keys(bits).length;
    for (let i = 0; i < packs.length; i++) await put('&pack=' + (had.packs + i + 1), new Blob(packs[i]));
    const { sent, ...story } = v, r = await (await put('', JSON.stringify({ ...story, cover, clips, packs: count, where, bits }))).json(); delete full[id];
    if (r.gone) { online.gone.push(id); await act('readwrite', s => s.delete(id)); await list(); return false; }
    online.stories = [...online.stories.filter(c => c.id !== id), { id, q: v.q, title: v.title, icon: v.icon, at: v.at, topic: v.topic, cover, clips, packs: count, rev: v.rev }]; return true;
  }
  const full = {}; // stories fetched since the page opened
  const fetched = id => full[id] = full[id] || (async () => { const s = await (await call('shelf?id=' + id)).json(); for (const c in s.bits) keep(c, new Blob([Uint8Array.from(atob(s.bits[c]), x => x.charCodeAt(0))], { type: 'audio/mpeg' })); return s; })().catch(e => { delete full[id]; throw e; });
  // Brings one story here from online, ready to play and to keep.
  async function bring(id) { const { where, bits, packs, clips, ...s } = await fetched(id); await act('readwrite', st => st.put({ ...s, sent: s.audio.length }, id)).catch(() => {}); return s; }
  // Its recordings, for when this device does not have them: id of a clip to its sound.
  async function sounds(id) {
    if (!online || !online.stories.some(c => c.id === id)) return new Map();
    const s = await fetched(id), packs = await Promise.all(Array.from({ length: s.packs }, (_, i) => call(`shelf?id=${id}&pack=${i + 1}`).then(r => r.arrayBuffer()))), out = new Map();
    for (const c in s.where) { const [p, at, size] = s.where[c]; out.set(c, new Blob([packs[p - 1].slice(at, at + size)], { type: 'audio/mpeg' })); }
    for (const c in s.bits) out.set(c, new Blob([Uint8Array.from(atob(s.bits[c]), x => x.charCodeAt(0))], { type: 'audio/mpeg' }));
    return out;
  }
  // A realistic picture for a story, ready to show: { url, blur, w, h, credit }, or null. Kept on this device once fetched.
  async function photo({ of, show }) {
    const name = 'photo1-' + of + '|' + show, old = await kept(name); let p;
    if (old) p = JSON.parse(await old.text()); else { p = await (await post('photo', { of, show })).json(); if (p.photo) keep(name, new Blob([JSON.stringify(p)])); }
    if (!p.photo) return null; const url = 'data:image/jpeg;base64,' + p.photo, img = new Image(); img.src = url; await img.decode();
    let c = img, size = [img.naturalWidth, img.naturalHeight]; // shrunk to almost nothing, then doubled step by step: a soft blur that costs an iPad nothing
    for (const w of [16, 32, 64, 128, 256]) { const n = document.createElement('canvas'); n.width = w; n.height = Math.max(6, Math.round(w * size[1] / size[0])); const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; }
    return { url, blur: c.toDataURL('image/jpeg', .8), w: img.naturalWidth, h: img.naturalHeight, credit: p.made ? 'Picture made with AI' : 'Photo: ' + [p.by || 'Wikimedia Commons', p.licence].filter(Boolean).join(', ') };
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // Listens until she stops talking, then sends the recording to be turned into words. Resolves to the words, or null if the mic is not allowed.
  // onLoud hears how loud she is, many times a second. ended tells whether she said anything, as soon as she stops and before the words are known.
  // open resolves once the microphone really hears, a moment after it is asked for. heard is true as soon as she has said something.
  // Small children stop to think in the middle of a sentence, so it waits over two seconds before it takes silence for the end.
  function listen(onLoud = () => {}) {
    let tellEnd, tellOpen, talked = 0; const ended = new Promise(r => { tellEnd = r; }), open = new Promise(r => { tellOpen = r; });
    let rec, over = false, stop = () => { over = true; if (rec && rec.state === 'recording') rec.stop(); };
    const words = (async () => {
      let mic, ctx, timer; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { return null; }
      try {
        const type = ['audio/webm;codecs=opus', 'audio/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!type) return null;
        const bits = []; rec = new MediaRecorder(mic, { mimeType: type, audioBitsPerSecond: 48000 }); rec.ondataavailable = e => e.data.size && bits.push(e.data);
        const stopped = new Promise(r => { rec.onstop = r; }); rec.start(); if (over) rec.stop(); else tellOpen();
        ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); const ear = ctx.createAnalyser(); ear.fftSize = 1024; ctx.createMediaStreamSource(mic).connect(ear);
        const wave = new Uint8Array(ear.fftSize), t0 = performance.now(); let last = t0, prev = t0; const quiet = [];
        timer = setInterval(() => {
          ear.getByteTimeDomainData(wave); let s = 0; for (const v of wave) s += ((v - 128) / 128) ** 2; const loud = Math.sqrt(s / wave.length), now = performance.now(), step = now - prev; prev = now; onLoud(loud);
          quiet.push(loud); if (quiet.length > 34) quiet.shift(); // the quietest moment of the last two seconds is the room itself: talking has gaps, a fan or a car does not
          if (loud > Math.max(.012, Math.min(...quiet) * 2.6)) { talked += step; last = now; }
          if (now - t0 > 25000 || talked > 250 && now - last > (talked < 1200 ? 2800 : 2200) || talked <= 250 && now - t0 > 8000 && now - last > 1600) stop();
        }, 60);
        await stopped; clearInterval(timer); mic.getTracks().forEach(t => t.stop()); onLoud(0); tellEnd(talked > 120);
        const sound = new Blob(bits, { type: type.split(';')[0] }); if (sound.size < 500) return '';
        return (await (await call('hear', { method: 'POST', headers: { 'content-type': sound.type }, body: sound })).json()).text || '';
      } finally { clearInterval(timer); mic.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); }
    })();
    words.catch(() => {}).then(() => tellEnd(false));
    return { stop: () => stop(), words, ended, open, get heard() { return talked > 120; } };
  }

  document.body.classList.add('site');
  return {
    get hello() { return hello; }, ask() { return hello = greet(); }, refresh() { stale = true; sync(); }, listen, bring, sounds, photo,
    speak: (voice, text, tone) => post('speak', { voice, text, tone }).then(r => r.json()),
    use: async n => { if (n === 'user') return { id: async () => 'me' }; if (n === 'db') return { collection: () => shelf }; if (n === 'sample') { const h = await hello; return h.stories ? sample : null; } return null; },
  };
})();
