// Saved stories, kept online so they outlive the iPad's browser data and play on every device that has the family link.
// GET            the cards for the shelf          GET ?id=S          one story        GET ?id=S&pack=1   its recordings
// PUT ?id=S&pack=1  recordings (sent first)       PUT ?id=S          the story        DELETE ?id=S       removes all of it
import { refuse, no } from '../lib/gate.js';
import { ready, files, shelf, changeShelf, cardOf } from '../lib/store.js';

const HEAD = { 'cache-control': 'no-store' }, ID = /^s\d{10,16}$/, MAX = 4.4e6;
const story = id => `stories/${id}/story.json`, pack = (id, n) => `stories/${id}/pack-${n}.bin`;
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

async function handle(request, work) {
  const stop = refuse(request); if (stop) return stop;
  if (!ready()) return no('no_shelf', 503);
  const u = new URL(request.url).searchParams, id = u.get('id'), n = u.has('pack') ? +u.get('pack') : 0;
  if (id !== null && !ID.test(id) || !Number.isInteger(n) || n < 0 || n > 9) return no('bad_story', 400);
  try { return await work(id, n); } catch (e) { console.error('shelf', request.method, e && e.name, e && e.message); return no('shelf_failed', 502); }
}

export const GET = request => handle(request, async (id, n) => {
  if (!id) { const { stories, gone } = await shelf(); return Response.json({ stories, gone }, { headers: HEAD }); }
  const f = await files.read(n ? pack(id, n) : story(id));
  return f ? new Response(f.body, { headers: { ...HEAD, 'content-type': n ? 'application/octet-stream' : 'application/json' } }) : no('no_story', 404);
});

export const PUT = request => handle(request, async (id, n) => {
  if (!id) return no('bad_story', 400);
  const body = Buffer.from(await request.arrayBuffer()); if (!body.length || body.length > MAX) return no('bad_story', 413);
  if (n) { await files.write(pack(id, n), body, 'application/octet-stream'); return Response.json({ ok: true }, { headers: HEAD }); }
  let s; try { s = JSON.parse(body); JSON.parse(s.beats); } catch { return no('bad_story', 400); }
  if ((await shelf()).gone.includes(id)) return Response.json({ gone: true }, { headers: HEAD });
  s = { ...s, q: text(s.q, 200), title: text(s.title, 60), icon: text(s.icon, 12), topic: text(s.topic, 20), at: +s.at || Date.now(), clips: +s.clips || 0, packs: Math.min(9, +s.packs || 0), cover: s.cover && JSON.stringify(s.cover).length < 40000 ? s.cover : null };
  await files.write(story(id), JSON.stringify(s), 'application/json');
  await changeShelf(x => ({ ...x, stories: [...x.stories.filter(o => o.id !== id), cardOf(id, s)] }));
  return Response.json({ ok: true }, { headers: HEAD });
});

export const DELETE = request => handle(request, async id => {
  if (!id) return no('bad_story', 400);
  let packs = 0; await changeShelf(x => { packs = (x.stories.find(o => o.id === id) || {}).packs || 0; return { ...x, stories: x.stories.filter(o => o.id !== id), gone: [...x.gone.filter(g => g !== id), id].slice(-1000) }; });
  await files.remove([story(id), `stories/${id}/before-photo.json`, ...Array.from({ length: packs }, (_, i) => pack(id, i + 1))]);
  return Response.json({ ok: true }, { headers: HEAD });
});
