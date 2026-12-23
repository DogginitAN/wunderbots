// The front door: a private key carried by the family's link, and a daily count kept in a signed cookie.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const digest = s => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
const num = (v, d) => (Number.isInteger(+v) && +v > 0 ? +v : d);
export const LIMITS = { story: num(process.env.WB_STORIES_A_DAY, 15), aside: num(process.env.WB_ASIDES_A_DAY, 40) };

export const no = (code, status) => Response.json({ code }, { status, headers: { 'cache-control': 'no-store' } });

// Returns a refusal to send back, or null when the caller may come in.
export function refuse(request, ...needs) {
  if (!process.env.WB_KEY) return no('not_set_up', 503);
  if (!same(request.headers.get('x-wb-key') || '', process.env.WB_KEY)) return no('no_key', 401);
  if (needs.some(n => !process.env[n])) return no('not_set_up', 503);
  return null;
}

export async function bodyOf(request, max = 20000) {
  const text = await request.text();
  if (text.length > max) return null;
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.WB_TIMEZONE || 'UTC' }).format(new Date());
const sign = s => createHmac('sha256', process.env.WB_KEY).update(s).digest('base64url');
export function used(request) {
  const raw = /(?:^|;\s*)wb=([^;]+)/.exec(request.headers.get('cookie') || ''), [day, story, aside, sig] = raw ? raw[1].split('~') : [];
  const good = day === today() && sig && same(sig, sign(`${day}~${story}~${aside}`));
  return { story: good ? +story : 0, aside: good ? +aside : 0 };
}
export function countCookie({ story, aside }) {
  const v = `${today()}~${story}~${aside}`;
  return `wb=${v}~${sign(v)}; Path=/api; Max-Age=172800; HttpOnly; Secure; SameSite=Strict`;
}
