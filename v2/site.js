// When Wunderbots runs on its own website instead of inside Claude, this stands in for what Claude's page provides:
// stories come from /api/story, voices from /api/speak, the microphone from /api/hear, and the shelf lives on this device.
const SITE = window.claude || !/^https?:$/.test(location.protocol) ? null : (() => {
  // The private link is ?for=KEY. It stays in the address so "Add to Home Screen" keeps it.
  let key = new URLSearchParams(location.search).get('for'); try { if (key) localStorage.setItem('wb-key', key); else key = localStorage.getItem('wb-key'); } catch (e) {}
  const call = async (path, init = {}) => {
    let r; try { r = await fetch('/api/' + path, { ...init, headers: { ...init.headers, 'x-wb-key': key || '' } }); } catch (e) { throw { code: init.signal && init.signal.aborted ? 'aborted' : 'offline' }; }
    if (r.ok) return r; let code = 'failed'; try { code = (await r.json()).code || code; } catch (e) {} throw { code };
  };
  const post = (path, data, init) => call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), ...init });
  const hello = call('hello').then(r => r.json()).catch(e => ({ code: e.code }));

  const sample = async (_, { signal, onText, ask }) => {
    const r = await post('story', ask, { signal }), rd = r.body.getReader(), dec = new TextDecoder(); let text = '';
    for (;;) { let x; try { x = await rd.read(); } catch (e) { throw { code: signal.aborted ? 'aborted' : 'offline' }; } text += dec.decode(x.value || new Uint8Array(), { stream: !x.done }); if (x.done) return { text }; onText({ text }); }
  };

  // Saved stories, kept in this browser
  const open = new Promise(r => { try { const q = indexedDB.open('wunderbots-shelf', 1); q.onupgradeneeded = () => q.result.createObjectStore('stories'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch (e) { r(null); } });
  const act = (mode, f) => open.then(d => new Promise((yes, no) => { if (!d) return no({ code: 'no_storage' }); const t = d.transaction('stories', mode), q = f(t.objectStore('stories')); t.oncomplete = () => yes(q && q.result); t.onerror = t.onabort = () => no({ code: 'no_storage' }); }));
  let tell = null; const list = async () => { const [keys, vals] = await Promise.all([act('readonly', s => s.getAllKeys()), act('readonly', s => s.getAll())]); if (tell) tell({ docs: keys.map((id, i) => ({ id, data: () => vals[i] })) }); };
  const shelf = { onSnapshot(f) { tell = f; list().catch(() => {}); }, doc: id => ({
    set: v => act('readwrite', s => s.put(v, id)).then(list), delete: () => act('readwrite', s => s.delete(id)).then(list),
    update: async v => { const old = await act('readonly', s => s.get(id)); if (old) await act('readwrite', s => s.put({ ...old, ...v }, id)).then(list); } }) };
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // Listens until she stops talking, then sends the recording to be turned into words. Resolves to the words, or null if the mic is not allowed.
  function listen() {
    let rec, over = false, stop = () => { over = true; if (rec && rec.state === 'recording') rec.stop(); };
    const words = (async () => {
      let mic, ctx, timer; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { return null; }
      try {
        const type = ['audio/webm;codecs=opus', 'audio/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!type) return null;
        const bits = []; rec = new MediaRecorder(mic, { mimeType: type, audioBitsPerSecond: 48000 }); rec.ondataavailable = e => e.data.size && bits.push(e.data);
        const ended = new Promise(r => { rec.onstop = r; }); rec.start(); if (over) rec.stop();
        ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); const ear = ctx.createAnalyser(); ear.fftSize = 1024; ctx.createMediaStreamSource(mic).connect(ear);
        const wave = new Uint8Array(ear.fftSize), t0 = performance.now(); let floor = .01, talked = 0, last = t0, prev = t0;
        timer = setInterval(() => {
          ear.getByteTimeDomainData(wave); let s = 0; for (const v of wave) s += ((v - 128) / 128) ** 2; const loud = Math.sqrt(s / wave.length), now = performance.now(), step = now - prev; prev = now;
          if (loud > Math.max(.018, floor * 2.6)) { talked += step; last = now; } else floor += (loud - floor) * .08;
          if (now - t0 > 15000 || talked > 250 && now - last > 1600 || !talked && now - t0 > 8000) stop();
        }, 60);
        await ended; clearInterval(timer); mic.getTracks().forEach(t => t.stop());
        const sound = new Blob(bits, { type: type.split(';')[0] }); if (sound.size < 500) return '';
        return (await (await call('hear', { method: 'POST', headers: { 'content-type': sound.type }, body: sound })).json()).text || '';
      } finally { clearInterval(timer); mic.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); }
    })();
    return { stop: () => stop(), words };
  }

  document.body.classList.add('site');
  return {
    hello, listen,
    speak: (voice, text, tone) => post('speak', { voice, text, tone }).then(r => r.json()),
    use: async n => { if (n === 'user') return { id: async () => 'me' }; if (n === 'db') return { collection: () => shelf }; if (n === 'sample') { const h = await hello; return h.stories ? sample : null; } return null; },
  };
})();
