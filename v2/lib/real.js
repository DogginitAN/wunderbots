// The moment a story steps out of the cartoon: one realistic picture that proves the very thing being explained, the way a
// how-it's-made show cuts to the factory. The writer describes the scene, an image model makes it, and Claude checks it before
// a 5-year-old sees it. The result is kept, so a story always shows the same picture and is only paid for once.
import Anthropic from '@anthropic-ai/sdk';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { files, ready } from './store.js';

const GATE = process.env.WB_GATEWAY_URL || 'https://ai-gateway.vercel.sh', MODEL = process.env.WB_PICTURE_MODEL || 'openai/gpt-image-2.6-sunburst';
const STYLE = 'Realistic documentary photograph, like a still from a television show about how things really work. Real materials, natural colours, bright soft light, landscape framing, the subject large and sharp and clear at a glance to a 5-year-old, calm and friendly. True to life: correct shapes, colours and numbers of parts. No text, labels, arrows, logos, borders, cartoon or drawing. No recognisable faces of people; hands are fine.';
export const promptOf = show => `${STYLE}\n\nThe picture: ${show}`;
const pathOf = want => `photos/${createHash('sha256').update(want.of + '|' + want.show).digest('hex').slice(0, 32)}.json`;
const small = data => sharp(data).rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
const claude = o => new Anthropic({ maxRetries: 1 }).beta.messages.create({ model: process.env.WB_MODEL || 'claude-opus-5-6', max_tokens: 3000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' }, ...o });
const wordsOf = r => r.content.filter(b => b.type === 'text').map(b => b.text).join('');

// pass: the token Vercel gives each request to its own functions, so no extra key is needed.
async function make(show, pass) {
  const r = await fetch(GATE + '/v1/images/generations', { method: 'POST', signal: AbortSignal.timeout(100000), headers: { authorization: 'Bearer ' + (process.env.AI_GATEWAY_API_KEY || pass), 'content-type': 'application/json' }, body: JSON.stringify({ model: MODEL, prompt: promptOf(show), n: 1, size: '1536x1024', quality: 'medium' }) });
  if (!r.ok) { const e = new Error(`picture ${r.status} ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; }
  return small(Buffer.from((await r.json()).data[0].b64_json, 'base64'));
}

// Made pictures can be wrong or odd. Answers '' when it is fine, or what is wrong with it.
async function wrong({ of, show }, data) {
  const r = await claude({
    system: 'You check pictures made for a show watched by a 5-year-old. The picture must look like a real photograph and clearly show the point it is there to prove, truthfully: a child will believe it. Turn it down for a wrong or impossible shape, extra or missing limbs or fingers, a misleading fact, writing, blood, wounds, surgery, needles, dead or suffering creatures, nudity, weapons, alcohol, smoking, or anything frightening. Small imperfections that nobody would notice are fine. Answer OK, or NO and the reason in under 15 words.',
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: data.toString('base64') } }, { type: 'text', text: `The point it proves: ${JSON.stringify(of)}. What was asked for: ${JSON.stringify(show)}` }] }],
  });
  const said = wordsOf(r).trim(); return r.stop_reason === 'refusal' ? 'refused' : /^\W*ok\b/i.test(said) ? '' : said || 'no answer';
}

const keep = (want, data) => ready() ? files.write(pathOf(want), JSON.stringify({ photo: data.toString('base64'), made: true }), 'application/json') : null;
export async function realPhoto(want, note = () => {}, pass = '') {
  if (ready()) { const f = await files.read(pathOf(want)).catch(() => null); if (f) { note({ kept: true }); return JSON.parse(await new Response(f.body).text()); } }
  if (!process.env.AI_GATEWAY_API_KEY && !pass) return { none: true };
  let bad = '';
  for (let go = 0; go < 2; go++) {
    const data = await make(bad ? `${want.show}. Take special care, because the last try was turned down: ${bad}` : want.show, pass); bad = await wrong(want, data); note({ ['try' + (go + 1)]: bad || 'ok' });
    if (!bad) { await Promise.resolve(keep(want, data)).catch(e => console.error('picture not kept', e.message)); return { photo: data.toString('base64'), made: true }; }
  }
  console.error('picture turned down', JSON.stringify(want), bad); return { none: true };
}
// A picture made elsewhere, for a story that is already saved.
export async function bring(want, url, note = () => {}) {
  const at = new URL(url); if (at.protocol !== 'https:' || at.hostname !== 'elevenlabsusercontent.com') throw new Error('not from there');
  const r = await fetch(at, { redirect: 'error', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('fetch ' + r.status);
  const data = await small(Buffer.from(await r.arrayBuffer())), bad = await wrong(want, data); note({ check: bad || 'ok', bytes: data.length }); if (bad) return false;
  await keep(want, data); return true;
}

// Plans the real-life moment for a story that was saved without a good one. Nothing is changed or made here.
export async function planReal(story, rules, hint = '') {
  const beats = JSON.parse(story.beats).filter(b => b.t !== 'real'), lines = beats.map((b, i) => `${i}. ${b.t}${b.who ? ' ' + b.who : ''}${b.name ? ' ' + b.name : ''}: ${b.line || ''}${b.answer ? ' ANSWER: ' + b.answer : ''}`);
  const r = await claude({
    max_tokens: 5000, system: rules,
    messages: [{ role: 'user', content: `This finished episode needs its real line. Her question was ${JSON.stringify(story.q)}. Its lines, numbered:\n${lines.join('\n')}\n\nWrite the one real line it needs, to go straight after the draw whose point it proves. The lines around it stay as they are, so it must fit between them. If the episode is about a feeling, about someone in her family, sad, scary or medical, answer {"none":"why, in a few words"}.${hint && ' Note: ' + hint} Answer with one JSON object only: {"after":number of that draw,"beat":{"t":"real",...}}` }],
  });
  const got = JSON.parse(/\{[\s\S]*\}/.exec(wordsOf(r))[0]), at = +got.after, b = got.beat; if (got.none) return { unsuitable: got.none };
  if (!(beats[at] && beats[at].t === 'draw') || !b || b.t !== 'real' || !b.line || !b.of || !b.show) return { bad: got };
  return { after: at, beat: { ...b, of: String(b.of).slice(0, 160), show: String(b.show).slice(0, 700) }, draws: lines.filter(l => /^\d+\. draw/.test(l)), prompt: promptOf(b.show) };
}
