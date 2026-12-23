import { ready } from '../lib/store.js';
import { refuse, used, LIMITS } from '../lib/gate.js';

// Lets the page find out, without spending anything, whether its key works and what is set up.
export function GET(request) {
  const stop = refuse(request); if (stop) return stop;
  return Response.json(
    { stories: !!process.env.ANTHROPIC_API_KEY, voices: !!process.env.ELEVENLABS_API_KEY, shelf: ready(), left: Math.max(0, LIMITS.story - used(request).story), limit: LIMITS.story },
    { headers: { 'cache-control': 'no-store' } },
  );
}
