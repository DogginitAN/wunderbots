import { refuse, no, bodyOf } from '../lib/gate.js';
import { realPhoto } from '../lib/real.js';

// One real photograph of the thing a story is about: { photo (JPEG as text), by, licence, title }, or { none: true } when nothing suits.
export async function POST(request) {
  const stop = refuse(request, 'ANTHROPIC_API_KEY'); if (stop) return stop;
  const b = await bodyOf(request), word = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 90) : ''), want = { of: word(b && b.of), show: word(b && b.show) };
  if (!want.of || !want.show) return no('bad_photo', 400);
  try { return Response.json(await realPhoto(want), { headers: { 'cache-control': 'no-store' } }); }
  catch (e) { console.error('photo failed', e.status || '', e.message); return no('failed', 502); }
}
