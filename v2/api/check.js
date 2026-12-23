import { POST as story } from './story.js';
import { POST as speak } from './speak.js';
import { POST as hear } from './hear.js';

// A health check for grown-ups: /api/check?for=KEY&q=... makes one real story, records one line and listens back to it.
// Add &only=voice to leave the story out, and &voice=granny to try another voice. It spends a little credit each time. The other endpoints check the key.
// A story still being written after 48 seconds is cut there, so the answer arrives before callers give up. &secs=20 cuts it sooner.
export async function GET(request) {
  const at = new URL(request.url), key = at.searchParams.get('for') || '', q = at.searchParams.get('q') || 'Why do cats purr?', t0 = Date.now(), most = Math.min(48, +at.searchParams.get('secs') || 48) * 1000;
  const post = (path, body, type = 'application/json') => new Request(new URL('/api/' + path, at), { method: 'POST', headers: { 'content-type': type, 'x-wb-key': key }, body });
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
