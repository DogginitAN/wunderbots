import { refuse, no, bodyOf } from '../lib/gate.js';
import { realPhoto } from '../lib/real.js';

// One realistic picture that proves a point in a story: { photo (JPEG as text), made }, or { none: true } when there is none. Older stories may get a photograph with { by, licence }.
export async function POST(request) {
  const stop = refuse(request, 'ANTHROPIC_API_KEY'); if (stop) return stop;
  const b = await bodyOf(request), word = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''), want = { of: word(b && b.of, 160), show: word(b && b.show, 700) };
  if (!want.of || !want.show) return no('bad_photo', 400);
  try { return Response.json(await realPhoto(want, undefined, request.headers.get('x-vercel-oidc-token') || ''), { headers: { 'cache-control': 'no-store' } }); }
  catch (e) { console.error('photo failed', e.status || '', e.message); return no('failed', 502); }
}
