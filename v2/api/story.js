import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';
import { refuse, no, bodyOf, used, countCookie, LIMITS } from '../lib/gate.js';

const { rules, shape } = JSON.parse(readFileSync(new URL('../lib/rules.json', import.meta.url), 'utf8'));
const text = (v, n) => (typeof v === 'string' ? v.replace(/\s+$/g, '').slice(0, n) : '');

// Streams an episode as JSON Lines. The prompt is built here, so the link can only ever be used to make Wunderbots stories.
export async function POST(request) {
  const stop = refuse(request, 'ANTHROPIC_API_KEY'); if (stop) return stop;
  const body = await bodyOf(request), q = text(body && body.q, 200).trim(); if (q.length < 3) return no('bad_question', 400);
  const aside = body.aside && typeof body.aside === 'object' ? { title: text(body.aside.title, 80), story: text(body.aside.story, 6000) } : null;
  const kind = aside ? 'aside' : 'story', count = used(request); if (count[kind] >= LIMITS[kind]) return no('daily_limit', 429);

  const ask = `Her question: ${JSON.stringify(q)}`;
  const content = aside
    ? `Right now the show ${JSON.stringify(aside.title)} is playing and she put her hand up with a question. The story so far:\n${aside.story}\n\nWrite ONLY a short aside of 4 to 6 lines that answers her in this same place with the same cast: says plus exactly one draw. No meta, go, guest, real, ask, do or end. Finish on a line that leads back into the story.\n\nShe may be following up. A short question such as "But why?" or "What does that mean?" is about the very last thing that was said, and that may be your answer to an earlier question of hers. Then go one step deeper than that answer: never repeat it, and never act as if she asked for the first time.\n\n${ask}`
    : `${shape}\n\n${ask}`;

  const claude = new Anthropic({ maxRetries: 1 });
  const events = claude.beta.messages.stream({
    model: process.env.WB_MODEL || 'claude-opus-5-6',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: process.env.WB_EFFORT || 'low' },
    system: [{ type: 'text', text: rules, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content }],
  }, { signal: request.signal });

  // Wait for the first words before answering, so a refused key or an empty balance reaches the page as a proper error.
  const parts = events[Symbol.asyncIterator]();
  const next = async () => {
    for (;;) {
      const { value: e, done } = await parts.next(); if (done) return null;
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') return e.delta.text;
      if (e.type === 'message_delta' && e.delta.stop_reason === 'refusal') throw new Error('refused');
    }
  };
  let first;
  try { first = await next(); } catch (e) {
    console.error('story failed', e.status || '', e.message);
    if (e.status === 429 || e.status === 529) return no('rate_limited', 429);
    if (e.status === 401 || e.status === 403) return no('claude_key', 502);
    return no(/credit balance/i.test(e.message) ? 'no_credit' : 'failed', 502);
  }
  if (first === null) return no('empty', 502);
  count[kind]++;
  const enc = new TextEncoder();
  const out = new ReadableStream({
    start(c) { c.enqueue(enc.encode(first)); },
    async pull(c) {
      try { const t = await next(); t === null ? c.close() : c.enqueue(enc.encode(t)); }
      catch (e) { console.error('story broke off', e.message); c.error(e); }
    },
    cancel() { events.abort(); },
  });
  return new Response(out, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': countCookie(count) } });
}
