const BASE = process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io';
const nap = ms => new Promise(r => setTimeout(r, ms));

// One call to ElevenLabs, tried again briefly when too many lines are being recorded at once.
export async function eleven(path, init) {
  for (let i = 0; ; i++) {
    const r = await fetch(BASE + path, { ...init, headers: { ...init.headers, 'xi-api-key': process.env.ELEVENLABS_API_KEY } });
    if (r.ok) return r.json();
    const said = (await r.text()).slice(0, 400);
    if (r.status === 429 && i < 3) { await nap(700 * (i + 1)); continue; }
    console.error('elevenlabs', path, r.status, said);
    const e = new Error('elevenlabs ' + r.status); e.status = r.status;
    e.code = /invalid_api_key|api_key_id|missing_permissions/i.test(said) ? 'voice_key' : /quota|credit/i.test(said) ? 'voice_credit' : /voice/i.test(said) && (r.status === 404 || r.status === 400) ? 'no_voice' : r.status === 401 || r.status === 403 ? 'voice_key' : r.status === 429 ? 'rate_limited' : 'failed';
    throw e;
  }
}
