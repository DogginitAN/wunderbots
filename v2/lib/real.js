// The moment a story steps out of the cartoon: one realistic picture that proves the very thing being explained, the way a
// how-it's-made show cuts to the factory. The writer describes the scene, an image model makes it, and Claude checks it before
// a 5-year-old sees it. The result is kept, so a story always shows the same picture and is only paid for once.
import Anthropic from '@anthropic-ai/sdk';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { files, ready } from './store.js';

// Pictures come from Cloudflare Workers AI. Its free plan covers about 95 a day from the small model or 7 from the big one, shared, and past that it
// refuses instead of charging. So the small one goes first, twice, and the big one only gets what the small one could not do.
const CLOUD = process.env.WB_CLOUDFLARE_URL || 'https://api.cloudflare.com', MODEL = process.env.WB_PICTURE_MODEL || '@cf/black-forest-labs/flux-2-klein-4b', BIGGER = '@cf/black-forest-labs/flux-2-klein-9b', TRIES = 3;
export const canMake = () => !!(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN);
const STYLE = 'Realistic documentary photograph, like a still from a television show about how things really work. Real materials, natural colours, bright soft light, landscape framing, the subject large and sharp and clear at a glance to a 5-year-old, calm and friendly. True to life: correct shapes, colours and numbers of parts. No text, labels, arrows, logos, borders, cartoon or drawing. No recognisable faces of people; hands are fine.';
export const promptOf = show => `${STYLE}\n\nThe picture: ${show}`;
const pathOf = want => `photos/${createHash('sha256').update(want.of + '|' + want.show).digest('hex').slice(0, 32)}.json`;
const small = data => sharp(data).rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
const claude = o => new Anthropic({ maxRetries: 1 }).beta.messages.create({ model: process.env.WB_MODEL || 'claude-opus-5-6', max_tokens: 3000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' }, ...o });
const wordsOf = r => r.content.filter(b => b.type === 'text').map(b => b.text).join('');

async function make(show, model = MODEL) {
  const form = new FormData(); for (const [k, v] of Object.entries({ prompt: promptOf(show), width: 1024, height: 768, seed: Math.floor(Math.random() * 1e9) })) form.append(k, String(v)); // the shape of an iPad screen
  const r = await fetch(`${CLOUD}/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`, { method: 'POST', signal: AbortSignal.timeout(45000), headers: { authorization: 'Bearer ' + process.env.CLOUDFLARE_AI_TOKEN }, body: form });
  if (!r.ok) { const e = new Error(`picture ${r.status} ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; }
  const said = await r.json(), art = (said.result || said).image; if (!art) throw new Error('no picture in the answer'); return small(Buffer.from(art, 'base64'));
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
export async function realPhoto(want, note = () => {}, model) { // naming a model is for trying one out: nothing is looked up or kept
  if (ready() && !model) { const f = await files.read(pathOf(want)).catch(() => null); if (f) { note({ kept: true }); return JSON.parse(await new Response(f.body).text()); } }
  if (!canMake()) return { none: true };
  let bad = '';
  for (let go = 0; go < TRIES; go++) {
    const data = await make(bad ? `${want.show}. Take special care, because the last try was turned down: ${bad}` : want.show, model || (go === TRIES - 1 ? BIGGER : MODEL)); bad = await wrong(want, data); note({ ['try' + (go + 1)]: bad || 'ok' });
    if (!bad && model) return { photo: data.toString('base64'), made: true };
    if (!bad) { await Promise.resolve(keep(want, data)).catch(e => console.error('picture not kept', e.message)); return { photo: data.toString('base64'), made: true }; }
  }
  console.error('picture turned down', JSON.stringify(want), bad); return { none: true };
}
// A picture made elsewhere, for a story that is already saved. It is sent to the store first, where only the family's key can reach it, and waits there.
const waiting = name => { if (!/^[a-z0-9-]{1,40}$/.test(name || '')) throw new Error('bad name'); return `incoming/${name}.jpg`; };
export async function hold(name, data) { const jpeg = await small(data); await files.write(waiting(name), jpeg, 'image/jpeg'); return jpeg.length; }
export async function held(name) { const f = await files.read(waiting(name)); return f && Buffer.from(await new Response(f.body).arrayBuffer()); }
export const letGo = name => files.remove([waiting(name)]);
export async function bring(want, name, note = () => {}) {
  const data = await held(name); if (!data) { note({ check: 'no such picture' }); return false; }
  const bad = await wrong(want, data); note({ check: bad || 'ok', bytes: data.length }); if (bad) return false;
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
