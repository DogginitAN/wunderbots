// The browser files own the writing rules and the voice list. This copies them to lib/rules.json for the server.
// `npm run prompts` rewrites the copy; `npm run check` (run on every deploy) fails if it is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const quiet = { fetch: () => new Promise(() => {}), console };
const box = vm.createContext(quiet);
for (const f of ['puppets.js', 'pictures.js', 'stage.js', 'sound.js', 'clips.js', 'studio.js', 'voice.js', 'writer.js']) vm.runInContext(read(f), box, { filename: f });
const made = JSON.stringify(vm.runInContext('({ rules: RULES, shape: SHAPE, voices: CAST_VOICES, tones: [...new Set([...Object.values(HOW), ...Object.values(TONE)])] })', box), null, 1) + '\n';
if (process.argv.includes('--check')) {
  if (read('lib/rules.json') !== made) { console.error('lib/rules.json is out of date. Run: npm run prompts'); process.exit(1); }
  console.log('lib/rules.json is up to date');
} else writeFileSync(new URL('lib/rules.json', root), made);
