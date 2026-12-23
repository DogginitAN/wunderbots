import { readFileSync } from 'node:fs';
import { refuse, no, bodyOf } from '../lib/gate.js';
import { eleven } from '../lib/eleven.js';

const { voices, tones } = JSON.parse(readFileSync(new URL('../lib/rules.json', import.meta.url), 'utf8'));

// Letter timings to word timings, leaving out the [tone] direction, which is not spoken.
export function wordsOf(a) {
  const out = []; let w = null, tag = false;
  if (a) a.characters.forEach((c, i) => {
    if (c === '[') tag = true;
    if (tag || /\s/.test(c)) { w = null; if (c === ']') tag = false; return; }
    if (!w) out.push(w = { text: '', start: a.character_start_times_seconds[i] });
    w.text += c; w.end = a.character_end_times_seconds[i];
  });
  return out;
}

const say = (voice, line) => eleven('/v1/text-to-dialogue/with-timestamps?output_format=mp3_44100_64', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ model_id: 'eleven_v4', inputs: [{ voice_id: voice, text: line }] }),
});

export async function POST(request) {
  const stop = refuse(request, 'ELEVENLABS_API_KEY'); if (stop) return stop;
  const b = await bodyOf(request, 4000), text = b && typeof b.text === 'string' ? b.text.replace(/[\[\]]/g, '').trim().slice(0, 600) : '';
  if (!text || !Object.hasOwn(voices, b.voice)) return no('bad_line', 400);
  const line = (tones.includes(b.tone) ? `[${b.tone}] ` : '') + text;
  try {
    let r;
    try { r = await say(voices[b.voice], line); }
    catch (e) { if (e.code !== 'no_voice' || b.voice === 'bold') throw e; r = await say(voices.bold, line); } // a library voice was withdrawn
    const ends = (r.alignment || {}).character_end_times_seconds || [];
    return Response.json({ audio: r.audio_base64, words: wordsOf(r.alignment), secs: ends.at(-1) || null }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) { return no(e.code || 'failed', e.code === 'rate_limited' ? 429 : 502); }
}
