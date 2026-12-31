import { POST as story } from './story.js';
import { POST as speak } from './speak.js';
import { POST as hear } from './hear.js';
import * as shelfApi from './shelf.js';
import { files, changeShelf, cardOf } from '../lib/store.js';
import { realPhoto, planReal, bring, hold, held, letGo } from '../lib/real.js';
import { refuse, no } from '../lib/gate.js';
import { questionIn } from '../lib/question.js';
import { readFileSync } from 'node:fs';

// A health check for grown-ups: /api/check?for=KEY&q=... makes one real story, records one line and listens back to it.
// Add &only=voice to leave the story out, and &voice=granny to try another voice. It spends a little credit each time. The other endpoints check the key.
// Add &only=question&q=... to see which question is found in a long ramble; separate several with | to try them at once.
// Add &only=aside&q=...&story=... to have one mid-story question answered.
// Add &only=shelf to save a made-up story online, read it back and remove it again. That one is free.
// A story still being written after 48 seconds is cut there, so the answer arrives before callers give up. &secs=20 cuts it sooner.
// &only=photo&of=...&show=... makes one realistic picture (&see=1 shows it, &with=9b tries the bigger model). &only=planphoto&id=S1,S2 plans one for saved stories and changes nothing; &hint=... steers it.
// &only=setphoto&id=S&plan={after,beat}&name=N puts the waiting picture N in (the story as it first was is kept). &only=dropphoto&id=S takes it out again.
// A picture made elsewhere is sent with PUT ?only=holdphoto&name=N, the key in the x-wb-key header and the picture as the body. &only=heldphoto&name=N shows it.
const saved = async id => { const f = await files.read(`stories/${id}/story.json`); return f && await new Response(f.body).text(); };
const resave = async (id, story) => { await files.write(`stories/${id}/story.json`, JSON.stringify(story), 'application/json'); await changeShelf(x => ({ ...x, stories: x.stories.map(s => s.id === id ? cardOf(id, story) : s) })); };
const rules = () => JSON.parse(readFileSync(new URL('../lib/rules.json', import.meta.url), 'utf8')).rules;
const planPhoto = async (id, hint) => { const was = await saved(id); return was ? { title: JSON.parse(was).title, now: JSON.parse(JSON.parse(was).beats).filter(b => b.t === 'real'), ...await planReal(JSON.parse(was), rules(), hint) } : { missing: true }; };
// plan: { after, beat }, as planPhoto gave it. The new picture takes the place of any the story had.
async function setPhoto(id, plan, name) {
  const was = await saved(id); if (!was) return { missing: true }; const s = JSON.parse(was), beats = JSON.parse(s.beats).filter(b => b.t !== 'real'), b = plan.beat, seen = {};
  if (!(beats[plan.after] && beats[plan.after].t === 'draw') || !b || b.t !== 'real' || !b.line || !b.of || !b.show) return { bad: true };
  if (!await bring({ of: b.of, show: b.show }, name, n => Object.assign(seen, n))) return seen;
  if (!await files.read(`stories/${id}/before-photo.json`).catch(() => null)) await files.write(`stories/${id}/before-photo.json`, was, 'application/json');
  beats.splice(plan.after + 1, 0, b); await resave(id, { ...s, beats: JSON.stringify(beats), rev: Date.now() }); await letGo(name); return { set: true, title: s.title, ...seen };
}
async function dropPhoto(id) { const was = await saved(id); if (!was) return { missing: true }; const s = JSON.parse(was); await resave(id, { ...s, beats: JSON.stringify(JSON.parse(s.beats).filter(b => b.t !== 'real')), rev: Date.now() }); return { dropped: true }; }

export async function PUT(request) {
  const stop = refuse(request); if (stop) return stop; const at = new URL(request.url); if (at.searchParams.get('only') !== 'holdphoto') return no('unknown', 400);
  const data = Buffer.from(await request.arrayBuffer()); if (!data.length || data.length > 4e6) return no('bad_photo', 400);
  try { return Response.json({ held: at.searchParams.get('name'), bytes: await hold(at.searchParams.get('name'), data) }, { headers: { 'cache-control': 'no-store' } }); } catch (e) { return no('bad_photo', 400); }
}
export async function GET(request) {
  const at = new URL(request.url), key = at.searchParams.get('for') || '', q = at.searchParams.get('q') || 'Why do cats purr?', t0 = Date.now(), most = Math.min(48, +at.searchParams.get('secs') || 48) * 1000;
  const post = (path, body, type = 'application/json') => new Request(new URL('/api/' + path, at), { method: 'POST', headers: { 'content-type': type, 'x-wb-key': key }, body });
  if (at.searchParams.get('only') === 'shelf') return Response.json(await tryShelf(at, key), { headers: { 'cache-control': 'no-store' } });
  if (at.searchParams.get('only') === 'question') {
    const stop = refuse(new Request(at, { headers: { 'x-wb-key': key } }), 'ANTHROPIC_API_KEY'); if (stop) return stop;
    return Response.json(await Promise.all(q.split('|').slice(0, 8).map(async said => { const t = Date.now(); return { said, found: await questionIn(said), took: Date.now() - t }; })), { headers: { 'cache-control': 'no-store' } });
  }
  if (at.searchParams.get('only') === 'aside') { const r = await story(post('story', JSON.stringify({ q, aside: { title: at.searchParams.get('title') || 'A story', story: at.searchParams.get('story') || '' } }))); return new Response(await r.text(), { status: r.status, headers: { 'cache-control': 'no-store' } }); }
  if (/photo$/.test(at.searchParams.get('only'))) {
    const stop = refuse(new Request(at, { headers: { 'x-wb-key': key } }), 'ANTHROPIC_API_KEY'); if (stop) return stop;
    const job = at.searchParams.get('only'), id = at.searchParams.get('id') || '', out = [];
    if (job === 'heldphoto') { const d = await held(at.searchParams.get('name')); return new Response(JSON.stringify(d ? { photo: d.toString('base64') } : { missing: true }).padEnd(120000), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
    if (job !== 'photo') { // planphoto and dropphoto: up to 6 saved stories at once. setphoto: one, with the plan and where the picture is
      const ids = id.split(',').filter(x => /^s\d{10,16}$/.test(x)).slice(0, 6), does = { planphoto: x => planPhoto(x, at.searchParams.get('hint') || ''), dropphoto: dropPhoto, setphoto: x => setPhoto(x, JSON.parse(at.searchParams.get('plan')), at.searchParams.get('name')) }[job]; if (!does) return no('unknown', 400);
      await Promise.all(ids.map(x => does(x).then(r => out.push({ id: x, ...r }), e => out.push({ id: x, error: e.message })))); return Response.json(out, { headers: { 'cache-control': 'no-store' } });
    }
    const want = { of: at.searchParams.get('of'), show: at.searchParams.get('show') };
    const notes = {}, p = await realPhoto(want, n => Object.assign(notes, n), { '4b': '@cf/black-forest-labs/flux-2-klein-4b', '9b': '@cf/black-forest-labs/flux-2-klein-9b' }[at.searchParams.get('with')]); if (at.searchParams.get('see') === 'text') return new Response(JSON.stringify({ ...p, notes, took: Date.now() - t0 }).padEnd(120000), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (at.searchParams.has('see') && p.photo) return new Response(Buffer.from(p.photo, 'base64'), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store' } });
    delete notes.small; return Response.json({ want, ...notes, took: Date.now() - t0, none: p.none, title: p.title, by: p.by, licence: p.licence, bytes: p.photo && p.photo.length * .75 | 0 }, { headers: { 'cache-control': 'no-store' } });
  }
  const answer = {};
  const writing = (async () => {
    if (at.searchParams.get('only') === 'voice') return 'skipped';
    const r = await story(post('story', JSON.stringify({ q }))); if (!r.ok) return { status: r.status, ...(await r.json()) };
    const firstWords = Date.now() - t0; let text = '', firstLine = 0, guest = 0, cut = false; const dec = new TextDecoder();
    for await (const c of r.body) { text += dec.decode(c, { stream: true }); if (!firstLine && text.includes('\n')) firstLine = Date.now() - t0; if (!guest && /"t":\s*"guest".*\n/.test(text)) guest = Date.now() - t0; if (Date.now() - t0 > most) { cut = true; break; } }
    return { ok: true, cut, firstWords, firstLine, guest, finished: Date.now() - t0, text };
  })().catch(e => ({ code: 'broke_off', message: e.message }));
  const talking = (async () => {
    const r = await speak(post('speak', JSON.stringify({ voice: at.searchParams.get('voice') || 'bolt', text: 'Why do cats purr when they are happy?', tone: 'excited' }))), v = await r.json(); if (!r.ok) return { status: r.status, ...v };
    const sound = Buffer.from(v.audio, 'base64'), took = Date.now() - t0, h = await hear(post('hear', sound, 'audio/mpeg'));
    return { ok: true, took, bytes: sound.length, secs: v.secs, words: v.words, heard: { status: h.status, ...(await h.json()) } };
  })().catch(e => ({ code: 'failed', message: e.message }));
  [answer.story, answer.voice] = await Promise.all([writing, talking]);
  return Response.json(answer, { headers: { 'cache-control': 'no-store' } });
}

async function tryShelf(at, key) {
  const id = 's0' + Date.now(), t0 = Date.now(), done = [];
  const call = async (method, more, body) => {
    const r = await shelfApi[method](new Request(new URL('/api/shelf' + more, at), { method, headers: { 'x-wb-key': key }, body })), got = Buffer.from(await r.arrayBuffer());
    done.push({ did: method + ' ' + more.replace(id, 'test'), status: r.status, bytes: got.length, at: Date.now() - t0 });
    return got;
  };
  const cards = JSON.parse(await call('GET', '')); if (cards.code) return { ok: false, ...cards, done };
  const sound = Buffer.from('not really a sound'), sent = await call('PUT', `?id=${id}&pack=1`, sound), saved = await call('PUT', `?id=${id}`, JSON.stringify({ q: 'test', title: 'Test', beats: '[]', clips: 1, packs: 1 }));
  const again = JSON.parse(await call('GET', '')), back = await call('GET', `?id=${id}&pack=1`), told = await call('GET', `?id=${id}`);
  await call('DELETE', `?id=${id}`); await changeShelf(x => ({ ...x, gone: x.gone.filter(g => g !== id) }));
  const after = JSON.parse(await call('GET', '')), left = await files.paths(`stories/${id}/`), has = l => (l.stories || []).some(s => s.id === id);
  return { ok: has(again) && back.equals(sound) && /"Test"/.test(told) && !has(after) && !left.length, stories: (after.stories || []).length, shelf: (after.stories || []).map(s => ({ id: s.id, title: s.title, asked: s.q, at: new Date(s.at).toISOString(), clips: s.clips, packs: s.packs })), sent: String(sent), saved: String(saved), done };
}
