import { refuse, no } from '../lib/gate.js';
import { eleven } from '../lib/eleven.js';
import { questionIn } from '../lib/question.js';

// Turns one short recording into words, and a long ramble into the question inside it. The recording is passed on and not kept here.
export async function POST(request) {
  const stop = refuse(request, 'ELEVENLABS_API_KEY'); if (stop) return stop;
  const type = (request.headers.get('content-type') || '').split(';')[0]; if (!/^audio\/[\w.+-]+$/.test(type)) return no('bad_sound', 400);
  const sound = await request.arrayBuffer(); if (sound.byteLength < 500 || sound.byteLength > 2_000_000) return no('bad_sound', 400);
  const form = new FormData(); form.set('model_id', 'scribe_v2'); form.set('language_code', 'en'); form.set('tag_audio_events', 'false'); form.set('timestamps_granularity', 'none');
  form.set('file', new Blob([sound], { type }), 'question.' + (type.includes('mp4') ? 'mp4' : type.includes('webm') ? 'webm' : 'audio'));
  try { const r = await eleven('/v1/speech-to-text', { method: 'POST', body: form }); return Response.json({ text: (await questionIn(String(r.text || ''))).slice(0, 180) }, { headers: { 'cache-control': 'no-store' } }); }
  catch (e) { return no(e.code || 'failed', e.code === 'rate_limited' ? 429 : 502); }
}
