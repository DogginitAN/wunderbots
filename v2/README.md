# Wunderbots v2

The same files run in two places: as a page inside Claude, and as a website of its own.

On the website, `site.js` stands in for what Claude's page provides, and `api/` does the work that needs keys:

| Path | What it does |
| --- | --- |
| `api/story` | Claude writes an episode and streams it |
| `api/speak` | ElevenLabs records one line |
| `api/hear` | ElevenLabs turns a spoken question into text |
| `api/hello` | Says what is switched on and how many stories are left today |
| `api/check` | Makes one real story and one recording to prove the keys work: `/api/check?for=WB_KEY` (add `&q=` a question, `&secs=20` to stop sooner, or `&only=voice&voice=nova` to test one voice) |

Settings (environment variables on the host, never in this repo): `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, and `WB_KEY`, the private part of the link (`/?for=WB_KEY`). Optional: `WB_STORIES_A_DAY` (15), `WB_ASIDES_A_DAY` (40), `WB_TIMEZONE` (UTC), `WB_MODEL`, `WB_EFFORT`.

The daily count lives in a signed cookie, so it guards against an enthusiastic child rather than someone who has the link. Keep the link private, and set limits on the keys themselves.

Try it locally with `npm install` and `node tools/dev.js`. After editing the writing rules or the voices, run `npm run prompts`.

How a guest is drawn: the `guest` line of an episode carries `look`, with the layers `back`, `body`, `head` and `front`. Parts marked `arm`, `leg` or `jaw` move when it acts. `writer.js` holds the rules and an example, `puppets.js` brings it to life. The guest without a `look` falls back to a simple shape.

Sound: `audio/` has the title song, four looping tunes and one file with all the effects (the times are in `sound.js`).
