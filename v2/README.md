# Wunderbots v2

The same files run in two places: as a page inside Claude, and as a website of its own.

On the website, `site.js` stands in for what Claude's page provides, and `api/` does the work that needs keys:

| Path | What it does |
| --- | --- |
| `api/story` | Claude writes an episode and streams it |
| `api/speak` | ElevenLabs records one line |
| `api/hear` | ElevenLabs turns a spoken question into text |
| `api/hello` | Says what is switched on and how many stories are left today |
| `api/shelf` | Keeps finished stories online, so every device with the link has them |
| `api/check` | Makes one real story and one recording to prove the keys work: `/api/check?for=WB_KEY` (add `&q=` a question, `&secs=20` to stop sooner, or `&only=voice&voice=nova` to test one voice, or `&only=shelf` to test the online shelf for free) |

Settings (environment variables on the host, never in this repo): `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, and `WB_KEY`, the private part of the link (`/?for=WB_KEY`). For the real-life pictures in new stories: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` (a token that may only use Workers AI); without them stories simply have no such picture. Optional: `WB_STORIES_A_DAY` (15), `WB_ASIDES_A_DAY` (40), `WB_TIMEZONE` (UTC), `WB_MODEL`, `WB_EFFORT`, `WB_PICTURE_MODEL`.

The daily count lives in a signed cookie, so it guards against an enthusiastic child rather than someone who has the link. Keep the link private, and set limits on the keys themselves.

Try it locally with `npm install` and `node tools/dev.js`. After editing the writing rules or the voices, run `npm run prompts`.

How a guest is drawn: the `guest` line of an episode carries `look`, with the layers `back`, `body`, `head` and `front`. Parts marked `arm`, `leg` or `jaw` move when it acts. `writer.js` holds the rules and an example, `puppets.js` brings it to life. The guest without a `look` falls back to a simple shape.

Sound: `audio/` has the title song, four looping tunes and one file with all the effects (the times are in `sound.js`).

One player for everything: spoken lines play through the same Web Audio player as the music (`line()` in `sound.js`). A separate `<audio>` element per line made the iPad set up its sound again at every line, which chopped up the music; those elements are only a stand-in now. Music goes down when somebody talks and stays down until nobody has spoken for 2.4 seconds. Pausing fades the tune out and brings it back in the same place (`rest()`).

Saved stories: a finished story is kept in the browser and copied to a private Vercel Blob store (`lib/store.js`; the store adds `BLOB_READ_WRITE_TOKEN` to the project by itself). Each story is `stories/ID/story.json` plus one or two packs of recordings, and `shelf.json` lists them all. Stories that a device made while offline are copied up the next time it opens the page. Removing a story removes it everywhere. Without a store the site still works and keeps stories on the device only. To try it locally, set `WB_STORE_DIR` to a folder.

Covers: `covers.js` draws a story's guest, in the place it lives, as the picture on its card. The speaker on a card has Nova read the title. That line is recorded once and then kept with the story.

Asking in the middle of a story: "I have a question" opens the microphone at once and no robot speaks first. The spoken help (`prompting()`) only plays when nobody said anything for 8 seconds, with the microphone off. When the words were unclear, Pip asks to hear them again and the microphone reopens by itself, once. From the moment the microphone is asked for until the words are known, nothing makes a sound.

Asking on: her questions and the answers she heard are kept with the story while it plays (`ep.asked`) and are part of what Claude is told the next time, so "But why?" can be about an answer. The button stays up during an answer and wiggles for a moment at its end.

Listening: `listeners.js` has the three robots step up to the microphone and move with her voice. On the home screen it moves the robots that are already there.

Rambling: when what was heard is long or has several sentences, `lib/question.js` asks Claude for the question inside it. If that takes over 5 seconds, the last question in the transcript is used. Try it with `/api/check?for=WB_KEY&only=question&q=...`.

Talking outside a story: `tell()` in `app.js` has a robot read a list of lines while the matching button lights up. It is used for the welcome, the question screen, the end screen and every message in `SAY`. Those lines are recorded in advance in `voices.mp3` (listed in `clips.js`), so they cost nothing. Change the words of one and it needs a new recording. The answer and the new questions at the end of a story are recorded with the story.

A new story goes on the shelf as soon as it is fully written, also when she leaves halfway. The bar on its cover shows how far she got, and opening it carries on from the start of that scene. Grown-ups opens after a press of a second and a half.
