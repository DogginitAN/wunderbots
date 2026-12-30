{
const $ = id => document.getElementById(id), body = document.body, store = { get(k) { try { return JSON.parse(localStorage.getItem('wb-' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('wb-' + k, JSON.stringify(v)); } catch (e) {} } };
const use = n => SITE ? SITE.use(n) : window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
const COL = { nova: '#7a3de0', bolt: '#1868d6', pip: '#157f3c', guest: '#c92347' }, CARD = ['#ffb3bd', '#a8e6cf', '#bcd9ff', '#ffe28a', '#dcc7ff'];
let names = { nova: 'Nova', bolt: 'Bolt', pip: 'Pip', guest: 'Guest' }, words = [], choiceDone, now = null, saved = [], shelfRef = null, spare = null;
const view = v => { body.dataset.view = v; };

const stage = new Stage($('stage')), voice = new Voice(), sound = new Sound();
const wake = () => { sound.wake(); voice.unlock(); };
stage.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ui = {
  title() {}, named(id, n) { names[id] = n; }, credit(t) { $('credit').textContent = t; },
  hush() { $('caption').classList.remove('up'); },
  caption(who, line) { const c = $('caption'); c.classList.add('up'); c.style.setProperty('--who', COL[who]); c.firstElementChild.textContent = names[who]; const p = c.lastElementChild; p.textContent = ''; let n = 0; words = line.split(' ').map(w => { const i = document.createElement('i'); i.textContent = w; p.append(i, ' '); const at = n / line.length; n += w.length + 1; return { i, at }; }); },
  progress(k) { for (const w of words) if (k >= w.at) w.i.className = 'on'; },
  choices(list) { const box = $('choices'); box.textContent = ''; box.className = 'up'; this.list = list; list.forEach((c, i) => { const b = document.createElement('button'), s = document.createElement('span'), t = document.createElement('div'); s.textContent = c.icon; t.textContent = c.label; b.append(s, t); b.onclick = () => { if (!choiceDone || b.disabled) return; const f = choiceDone; choiceDone = null; f(c); }; box.append(b); }); return this.again(); },
  again() { return new Promise(r => { choiceDone = r; }); },
  glow(k) { [...$('choices').children].forEach((b, i) => b.classList.toggle('glow', i === k)); },
  mark(c) { const b = $('choices').children[this.list.indexOf(c)]; this.glow(-1); if (b) { b.classList.add(c.ok ? 'yes' : 'no'); if (!c.ok) b.disabled = true; } },
  clearChoices() { stage.asking = false; stage.layout(); choiceDone = null; const box = $('choices'); if (!box.firstChild) return; box.classList.add('bye'); setTimeout(() => { if (box.classList.contains('bye')) { box.className = ''; box.textContent = ''; } }, 230); },
};
const dir = new Director(stage, voice, sound, ui); dir.hands = new Hands(stage, sound, () => dir.held);
dir.findPhoto = SITE ? b => SITE.photo(b) : null;
const ears = new Listeners($('ears'), { calm: stage.calm, home: () => stage.cast });
const spark = new Spark({
  calm: stage.calm, leave: () => sound.play('pop', .5),
  above() { const all = ['nova', 'bolt', 'pip'].map(id => (body.dataset.view === 'hand' && $('ears').clientWidth ? ears.crew : stage.cast).get(id).g.getBoundingClientRect()), size = Math.min(innerWidth, innerHeight) * .06; return { x: (all[0].x + all[2].right) / 2, y: Math.max(size + 12, Math.min(...all.map(r => r.y)) - size - 14) }; },
  landed(x, y) { sound.play('ding', .5); const at = dir.hands.at({ clientX: x, clientY: y }, stage.fxG); dir.hands.sparkle(at.x, at.y, stage.fxG); if (dir.live) return; ['nova', 'bolt', 'pip'].forEach((id, i) => { const p = stage.cast.get(id); setTimeout(() => { if (!p.busy()) p.act(['jump', 'jump', 'nod'][i]); }, i * 110); }); },
});

for (const id of ['nova', 'bolt', 'pip']) stage.addActor(BOTS[id]);
function clubhouse(home) {
  telling++; voice.hush(); dir.stop(); ui.clearChoices(); $('caption').classList.remove('up'); $('caption').lastElementChild.textContent = ''; words = []; body.classList.remove('held'); stage.titles(false);
  if (stage.ride) stage.endRide(); stage.hideBoard(true); stage.dropGuest(); stage.setPlace('clubhouse'); stage.irisTo = 1; stage.camTo = { x: 0, y: 0, z: 1 };
  stage.small = 1; stage.liftTo = home ? (stage.wide ? 206 : 190) : 0; if (home) requestAnimationFrame(settle); stage.layout(); for (const p of stage.cast.values()) { p.mood = 'happy'; p.look = [0, 0]; }
}
// On the home screen the robots stand just above the question box, however tall the screen is.
function settle() {
  if (body.dataset.view !== 'home') return; const k = stage.H / (innerHeight || 1), top = $('form').getBoundingClientRect().top * k + stage.top, under = document.querySelector('h1').getBoundingClientRect().bottom * k + stage.top; if (!(top > 0)) return;
  stage.liftTo = Math.max(0, FLOOR + 40 - top); stage.small = clamp((top - under - 50) / (stage.wide ? 330 : 292), .6, stage.wide ? 1 : 1.15); stage.layout();
}
function goHome() { unhear(); spark.off(); leave(); clubhouse(true); sound.music(0); note(''); $('askTitle').textContent = 'What do you want to know?'; view('home'); browsing = false; drawShelf(); tell([['nova', 'What shall we find out next?']]); }
// Leaving in the middle: remember the place, and let a story that is well under way finish being written, so it is waiting on the shelf.
function leave() {
  const ep = now; now = null; if (!ep || !ep.script) return; const early = !(ep.i > 2); if (ep.script.cancel && !ep.script.done && early) { ep.script.cancel(); return; }
  if (body.dataset.view !== 'fin') setPlaceIn(ep, ep.i); if (ep.script.done) remember(ep);
}
const spot = ep => ep.id || 'b' + ep.title.replace(/\W/g, '');
// Where to carry on: from the trip that led to the scene she was in. null when there is nothing worth carrying on with.
function setPlaceIn(ep, i) {
  const all = store.get('places') || {}, B = ep.script.beats; let at = i === undefined ? -1 : Math.min(i, B.length - 1); if (at >= 0 && B[at].t === 'end') at = -1; while (at >= 0 && B[at].t !== 'go') at--;
  delete all[spot(ep)]; if (at > 0) all[spot(ep)] = [at, Math.min(.95, i / Math.max(B.length, 25))]; store.set('places', Object.fromEntries(Object.entries(all).slice(-60)));
}
const placeOf = e => { const p = (store.get('places') || {})[spot(e)]; return Array.isArray(p) && p[0] > 0 ? p : null; };

// ---- talking outside a story, so nobody has to read
let telling = 0;
// Reads lines aloud one after another, lighting up the thing each one belongs to: [who, line, element].
async function tell(lines) {
  if (rec) return; // she is talking: nobody talks over her
  const me = ++telling, where = body.dataset.view, held = where === 'hand'; voice.hush(); if (!held) { voice.stop(); dir.ahead = new Map(); } document.querySelectorAll('.lit').forEach(e => e.classList.remove('lit'));
  for (const [who, line, el] of lines) {
    if (!line) continue; if (me !== telling || body.dataset.view !== where) return; if (el) el.classList.add('lit');
    if (held) await voice.say(who, line); else await dir.speak({ t: 'say', who, line }, () => { const p = stage.cast.get(who); if (p) p.mood = 'happy'; });
    if (el) el.classList.remove('lit'); if (me === telling && lines.length > 1) await new Promise(r => setTimeout(r, 250));
  }
}
const quietly = () => { telling++; voice.hush(); if (body.dataset.view !== 'hand') voice.stop(); document.querySelectorAll('.lit').forEach(e => e.classList.remove('lit')); };
const SAY = {
  what: ['nova', 'Tap the red microphone, and tell me what you are wondering about.'], again: ['pip', 'I did not hear that. Can you say it again, nice and loud?'], ears: ['pip', 'My ears are not working. Can you get a grown-up to help?'],
  daily_limit: ['pip', 'We are sleepy now. New stories come back tomorrow. But you can tap a picture and watch one!'], rate_limited: ['pip', 'We need a little rest. Tap a picture and watch a story while we wait.'],
  offline: ['bolt', 'I cannot find the internet! I looked everywhere! Tap a picture and watch a story instead.'], lost: ['bolt', 'Oops! We got lost on the way! Tap the green button and we will try again!'], grown: ['nova', 'Uh oh. We need a grown-up to help. Can you go and get one?'],
};
// Shows a message, and has a robot say it in words for her.
function note(text, say) { $('note').textContent = text; if (say) return tell([SAY[say]]); }

// ---- playing a story
async function perform(ep, from = 0) {
  now = ep; view('show'); note('');
  const how = await dir.play(ep.script, { from, filler: ep.fresh ? filler : null, onBeat: (i, b) => { if (b.t !== 'meta') spark.pop(); ep.i = i; ep.busy = b.t === 'go' || b.t === 'guest' || b.t === 'end'; handy(); if (b.t === 'meta') { ep.title = b.title; ep.icon = b.icon; ep.topic = b.topic; } if (b.t === 'guest' && ep.fresh) voice.prep('nova', ep.title); } });
  if (how === 'stopped') return;
  if (how === 'failed') return trouble(ep);
  finish(ep);
}
// Asking is possible between lines, and any time while the story is paused.
function handy() { $('hand').hidden = !sampler || !now || now.i === undefined || now.busy && !dir.held; }
let wanted = null; // the story tapped last, while it is on its way
async function watch(ep, asked) {
  unhear(); wanted = ep; wake(); if (!asked) spark.off();
  if (ep.away) { // made on another device, so its lines have to come here first
    note('Getting your story...'); tell([['nova', 'Here it comes!']]); let s; try { s = entry(ep.id, await SITE.bring(ep.id)); } catch (e) {} if (wanted !== ep || body.dataset.view !== 'home') return;
    if (!s) { note(siteTrouble('offline'), 'offline'); return; } ep = s;
  }
  clubhouse(); voice.studio.newShow(); voice.studio.recall(ep.audio, SITE && ep.id ? () => SITE.sounds(ep.id) : null); wake(); sound.music(1, 'clubhouse'); perform({ q: ep.q, audio: ep.audio, title: ep.title, icon: ep.icon, id: ep.id, script: new Script(ep.beats) }, (at => at && at[0] < ep.beats.length ? at[0] : 0)(placeOf(ep)));
}
const FILL = [['pip', 'thinking', 'I will pack a snack.', 'nod'], ['bolt', 'silly', 'I bet I already know. It is cheese. The answer is always cheese.', 'dance'], ['nova', 'thinking', 'Let me look at the map.', null], ['bolt', 'excited', 'Watch this! I can stand on my head!', 'flip'], ['pip', 'shy', 'I found a map. It is a drawing of a duck.', 'shrug'], ['nova', 'excited', 'Nearly ready! Boots on, everybody!', 'jump'], ['bolt', 'worried', 'I have put both boots on one foot.', 'fall'], ['pip', 'happy', 'I like waiting. It is like a very slow surprise.', 'wobble']];
let fillAt = Math.floor(Math.random() * 8);
async function filler() { const [w, mood, line, act] = FILL[fillAt++ % FILL.length], b = { t: 'say', who: w, mood, line, act }; await dir.speak(b, () => dir.stageIt(b)); await dir.wait(.9); }
let sampler = null; const sampleReady = use('sample').then(s => { sampler = s; handy(); return s; });

async function ask(q, by) {
  unhear();
  q = q.replace(/\s+/g, ' ').trim(); if (q.length < 3) { note('Tell the robots what you are wondering about.', 'what'); return; }
  const old = [...BUILT_IN, ...saved].find(e => e.q.toLowerCase().replace(/\W/g, '') === q.toLowerCase().replace(/\W/g, '')); $('q').value = ''; $('q').blur(); if (!spark.on) spark.from(by || $('go')); if (old) return watch(old, true);
  wake(); clubhouse(); view('show'); $('hand').hidden = true;
  const ep = now = { q, title: q, icon: '⭐', fresh: true, id: 's' + Date.now(), script: new Script() }, me = dir.run;
  voice.studio.newShow(); const intro = (async () => { const a = { t: 'say', who: 'nova', mood: 'excited', act: 'jump', line: /[?.!]$/.test(q) ? q : q + '?' }, b = { t: 'say', who: 'bolt', mood: 'surprised', act: 'spin', line: 'Ooh! I have always wondered that!' }; dir.ahead = new Map(); voice.prepBeat(a); const gold = await spark.swell(); if (dir.run !== me) return; const titles = dir.opening(gold); spark.melt(); await titles; if (dir.run !== me) return; spark.from(); await dir.ready(a, me, filler); if (dir.run !== me) return; await dir.speak(a, () => dir.stageIt(a)); if (dir.run === me && !(ep.script.beats.length > 1)) await dir.speak(b, () => dir.stageIt(b)); })();
  const s = sampler || await Promise.race([sampleReady, new Promise(r => setTimeout(() => r(null), 9000))]);
  if (now !== ep) return; ep.script = s ? write(s, prompt(q), { ask: { q } }) : (() => { const x = new Script(); (SITE ? SITE.hello : Promise.resolve({})).then(h => x.finish({ code: h.code || 'none' })); return x; })();
  ep.script.whole.then(ok => { if (!ok) return; ep.whole = true; const m = ep.script.beats.find(b => b.t === 'meta'); if (m) Object.assign(ep, { title: m.title, icon: m.icon, topic: m.topic }); remember(ep); }); // on the shelf as soon as it is written, watched or not
  (async () => { for (let i = 0; i < 5; i++) { const b = await ep.script.at(i); if (!b || now !== ep || dir.script || b.t === 'guest' || b.who === 'guest') return; voice.prepBeat(b); } })(); // record the first lines while the titles play
  await intro; if (now !== ep || dir.run !== me) return; perform(ep);
}
function trouble(ep) {
  spark.off();
  const code = ep.script.err && ep.script.err.code; clubhouse(true); view('home'); drawShelf(); $('q').value = ep.q;
  const what = SITE ? siteTrouble(code) : code === 'none' ? 'New stories only work when this page is open in Claude, signed in. You can still watch the ones on the shelf.' : code === 'not_granted' ? 'A grown-up needs to allow Claude to write stories. Press Go to be asked again.' : code === 'rate_limited' ? 'The robots are having a rest. Watch one from the shelf and try again in a little while.' : 'The robots got lost on the way. Press Go to try again.';
  const p = stage.cast.get('bolt'); p.mood = 'worried'; p.act('shrug'); now = null; note(what, SAY[code] ? code : ['no_key', 'no_credit', 'claude_key', 'none', 'not_granted'].includes(code) ? 'grown' : 'lost');
}
const siteTrouble = code => ({ no_key: 'New stories need the private link. Ask a grown-up to open it again.', daily_limit: 'The robots are sleepy! New stories come back tomorrow. You can still watch the ones on the shelf.', rate_limited: 'The robots are having a rest. Watch one from the shelf and try again in a little while.', no_credit: 'A grown-up needs to look at this: the story credits have run out.', claude_key: 'A grown-up needs to look at this: the Claude key is not working.', offline: 'The robots cannot reach the internet. Watch one from the shelf!', none: 'New stories are not switched on yet. You can watch the ones on the shelf.' })[code] || 'The robots got lost on the way. Press Go to try again.';
// Every line of a story as the recordings know it. The guest's voice is the story's own, whichever story is playing now.
function linesOf(ep) {
  const B = ep.script.beats, g = B.find(b => b.t === 'guest'), key = (who, l) => (who === 'guest' ? g ? g.voice : 'nova' : who) + '|' + voice.clean(l);
  return [key('nova', ep.title), ...B.flatMap(b => [...[b.line, b.yay, ...(b.choices || []).flatMap(c => [c.label + '?', c.reply])].filter(Boolean).map(l => key(b.who, l)), ...(b.t === 'end' ? [b.answer, ...(b.next || []).map(n => n.q)].filter(Boolean).map(l => key('nova', l)) : [])])];
}
// Puts a new story on the shelf, or adds recordings made since to one that is there.
async function remember(ep) {
  if (!shelfRef || !ep.id) return; const audio = JSON.stringify(voice.studio.notes(linesOf(ep))), B = ep.script.beats;
  if (ep.fresh) { if (!ep.whole) return; ep.fresh = false; ep.count = audio.length; const doc = { q: ep.q, title: ep.title, icon: ep.icon, at: +ep.id.slice(1), topic: ep.topic || '', cover: coverOf(B), beats: JSON.stringify(B), audio, titleKey: voice.key('nova', ep.title) }; try { await shelfRef.doc(ep.id).set(doc); } catch (e) { console.warn('save failed', e && e.code); } }
  else if (saved.some(e => e.id === ep.id) && audio.length > (ep.count || JSON.stringify(ep.audio || {}).length) + 9) { ep.count = audio.length; shelfRef.doc(ep.id).update({ audio }).catch(() => {}); }
}
async function finish(ep) {
  const end = [...ep.script.beats].reverse().find(b => b.t === 'end') || {}; $('answer').textContent = end.answer || ''; const n = $('next'); n.textContent = '';
  (end.next || []).forEach((x, i) => n.append(card(x.icon, x.q, '', i + 1, e => ask(x.q, e.currentTarget)))); $('fin').querySelector('h2').hidden = !(end.next || []).length;
  $('caption').classList.remove('up'); stage.liftTo = stage.wide ? 215 : 260; stage.hideBoard(); stage.layout(); view('fin'); setTimeout(() => { if (body.dataset.view === 'fin') sound.music(1, stage.place); }, 4000);
  setPlaceIn(ep); readEnd(); remember(ep);
}
// The end screen, read aloud: the answer, then each new question as its card lights up.
function readEnd() { tell([['nova', $('answer').textContent, $('answer')], ...($('next').children.length ? [['nova', 'Now I wonder...']] : []), ...[...$('next').children].map(b => ['nova', b.lastChild.textContent, b])]); }

// ---- hand up: ask in the middle of a story
// What has been seen up to now, with her earlier questions and the answers where they came, so that "But why?" can be about an answer too. ep.asked holds { q, at, s, i }.
function storySoFar(ep) {
  const told = b => b.t === 'guest' ? `(${b.name} the guest arrives)` : b.t === 'go' ? `(they travel to ${b.to})` : b.line ? `${b.who}: ${b.line}` : '';
  const asked = i => (ep.asked || []).filter(a => a.at === i).flatMap(a => [`(She put her hand up and asked: "${a.q}")`, ...a.s.beats.slice(0, a.i + 1).map(told)]);
  return ep.script.beats.slice(0, ep.i + 1).flatMap((b, i) => [told(b), ...asked(i)]).filter(Boolean).join('\n').slice(-5000);
}
function handUp() { if (!now || dir.held && body.dataset.view !== 'show') return; dir.hold(true); sound.music(0); spare = now; $('askTitle').textContent = 'What are you wondering?'; view('hand'); ears.arrive(); note(''); SITE && hears ? hear() : prompting(); }
// Whoever says "I have a question" starts asking it at once, so the microphone opens by itself and no robot speaks first. How it works is only explained when nobody has said anything.
function prompting() { tell([[...SAY.what, $('mic')], ...[...$('quick').children].map(b => ['nova', b.dataset.say, b])]); }
function handDown() { unhear(); spark.off(); quietly(); view('show'); sound.music(1, stage.place); dir.hold(false); body.classList.remove('held'); spare = null; }
async function aside(q, by) {
  unhear(); quietly(); q = q.trim(); if (q.length < 3) return note('Tell the robots what you are wondering about.', 'what'); if (!sampler) return; if (!spark.on) spark.from(by || $('go')); note(''); $('q').value = ''; $('q').blur(); const ep = spare || now, at = ep.i; spare = null;
  dir.stop(); if (stage.ride) stage.endRide(); stage.irisTo = 1; ui.clearChoices(); stage.hideBoard(); stage.layout(); body.classList.remove('held'); view('show'); wake(); sound.music(1, stage.place); $('hand').hidden = true;
  const me = dir.run, a = { t: 'say', who: 'nova', mood: 'thinking', line: ((ep.asked || []).some(a => a.at === at) ? 'Ooh, another one! ' : 'Hands up! Somebody has a question. ') + q }; dir.ahead = new Map(); voice.prepBeat(a); const so = storySoFar(ep), s = write(sampler, asidePrompt(q, ep.title, so), { aside: true, ask: { q, aside: { title: ep.title, story: so } } }), mine = { q, at, s, i: -1 }; (ep.asked = ep.asked || []).push(mine);
  await dir.ready(a, me, filler); if (dir.run !== me || now !== ep) return s.cancel();
  await dir.speak(a, () => dir.stageIt(a)); if (dir.run !== me || now !== ep) return s.cancel();
  const how = await dir.play(s, { filler, aside: true, onBeat: i => { spark.pop(); mine.i = i; ep.busy = false; handy(); } }); // she can ask on, right through the answer
  const round = dir.run; spark.pop(); if (how === 'stopped' || now !== ep) return s.cancel();
  stage.hideBoard(); if (how === 'failed') { const b = { t: 'say', who: 'pip', mood: 'shy', line: 'I do not know that one yet. Let us ask again later.' }; await dir.speak(b, () => dir.stageIt(b)); if (now !== ep) return; }
  else { // a moment to ask the next one before the story goes on
    $('hand').classList.add('more'); await dir.wait(2.2); $('hand').classList.remove('more'); if (dir.run !== round || now !== ep) return;
  }
  perform(ep, at);
}

// ---- shelf
function card(ic, text, small, i, fn) { const b = document.createElement('button'), s = document.createElement('span'), e = document.createElement('em'); s.textContent = ic; s.style.setProperty('--c', CARD[i % 5]); e.textContent = text; if (small) { const m = document.createElement('small'); m.textContent = small; e.append(m); } b.append(s, e); b.onclick = fn; return b; }
const IDEAS = [['🐱', 'Why do cats purr?'], ['🌊', 'Why is the sea salty?'], ['🦴', 'What happened to the dinosaurs?'], ['😴', 'Why do I have to sleep?'], ['🌈', 'Where do rainbows go?'], ['✈️', 'How do planes stay up?'], ['🤧', 'Why do I sneeze?']];
// A picture-book cover to tap, with a speaker that reads its title aloud. A story nobody has asked for yet has its icon and a question mark.
function book(title, i, fn, { story, ic }) {
  const d = document.createElement('div'), b = document.createElement('button'), art = document.createElement('span'), t = document.createElement('b'), say = document.createElement('button');
  d.className = 'book' + (story ? '' : ' idea'); art.style.setProperty('--c', CARD[i % 5]); t.textContent = title; b.append(art, t); b.onclick = fn;
  if (story) { const show = u => { if (u) { const m = new Image(); m.alt = ''; m.src = u; art.prepend(m); } else art.prepend(story.icon); }; covers.of(story.id || 'b' + title.replace(/\W/g, ''), () => story.cover || coverOf(story.beats)).then(show); art.insertAdjacentHTML('beforeend', '<svg class="go" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'); const at = placeOf(story); if (at) { const p = document.createElement('i'); p.className = 'part'; p.style.setProperty('--k', at[1]); art.append(p); } }
  else art.textContent = ic;
  say.className = 'say'; say.setAttribute('aria-label', 'Read aloud: ' + title); say.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/></svg>'; say.onclick = () => readTitle(title, story, say);
  d.append(b, say); return d;
}
async function readTitle(title, story, btn) {
  if (rec) return;
  quietly(); const me = telling, key = voice.key('nova', title), st = voice.studio; wake(); voice.stop(); dir.ahead = new Map(); btn.classList.add('on');
  try {
    let e = story; if (e && e.away) try { e = entry(e.id, await SITE.bring(e.id)) || e; } catch (x) {}
    if (e && e.audio && e.audio[key]) st.recall({ [key]: e.audio[key] }, SITE && e.id ? () => SITE.sounds(e.id) : null);
    if (me !== telling || body.dataset.view !== 'home') return;
    await dir.speak({ t: 'say', who: 'nova', mood: 'happy', line: title }); if (body.dataset.view === 'home' && me === telling) ui.hush();
    const note = st.notes([key]); if (e && e.id && e.audio && !e.audio[key] && note[key] && shelfRef && saved.some(s => s.id === e.id)) shelfRef.doc(e.id).update({ audio: JSON.stringify({ ...e.audio, ...note }), titleKey: key }).catch(() => {}); // recorded once, then it stays with the story
  } finally { btn.classList.remove('on'); }
}
// The shelf starts with her newest stories, and stays there unless somebody scrolls it. iPads like to hold on to the card that was
// in view, which hid stories that arrived from online a moment later, off to the left.
let browsing = false;
function toStart() { browsing = false; const s = $('shelf'); s.scrollLeft = 0; edges(); for (const ms of [60, 400]) setTimeout(() => { if (!browsing && s.scrollLeft) { s.scrollLeft = 0; edges(); } }, ms); }
for (const e of ['pointerdown', 'touchstart', 'wheel', 'keydown']) $('shelf').addEventListener(e, () => { browsing = true; }, { passive: true });
function drawShelf() { const s = $('shelf'), at = s.scrollLeft; s.style.scrollSnapType = 'none'; s.textContent = ''; let i = 0; for (const e of [...saved, ...BUILT_IN]) s.append(book(e.title, i++, () => watch(e), { story: e })); for (const [ic, q] of IDEAS) if (!saved.some(e => e.q === q)) s.append(book(q, i++, e => ask(q, e.currentTarget), { ic })); s.scrollLeft = browsing ? at : 0; edges(); requestAnimationFrame(() => { s.style.scrollSnapType = ''; if (!browsing) toStart(); });
  const l = $('saved'); l.textContent = ''; if (!saved.length) { const li = document.createElement('li'); li.textContent = 'None yet.'; l.append(li); } for (const e of saved) { const li = document.createElement('li'), t = document.createElement('span'), b = document.createElement('button'); t.textContent = e.title; b.textContent = 'Remove'; b.onclick = () => { if (b.textContent === 'Remove') { b.textContent = 'Really remove?'; return; } shelfRef.doc(e.id).delete().catch(() => { b.textContent = 'Could not remove'; }); }; li.append(t, b); l.append(li); } }
(async () => { const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return; try { const id = await user.id(); if (!id) return; shelfRef = db.collection('data/users/' + id); shelfRef.onSnapshot(snap => { saved = snap.docs.map(d => entry(d.id, d.data())).filter(Boolean).sort((a, b) => b.at - a.at); drawShelf(); }, () => {}); } catch (e) {} })();
// One saved story, checked. One that is still online only has its card: no lines yet, just what its cover needs.
function entry(id, v) {
  try {
    const e = { id, q: String(v.q), title: String(v.title), icon: icon(v.icon), at: +v.at, audio: notesFrom(v.audio) }; if (!v.away) return { ...e, beats: JSON.parse(v.beats).map(b => readBeat(JSON.stringify(b))).filter(Boolean) };
    const c = v.cover || {}, g = c.guest && readBeat(JSON.stringify(c.guest)); return { ...e, away: true, cover: { guest: g && g.t === 'guest' ? g : null, to: c.to } };
  } catch (e) { return null; }
}
let tellLeft = () => {};
const notesFrom = v => { try { const o = JSON.parse(v || '{}'), r = {}; for (const k in o) { const [id, flow, secs, marks] = o[k]; if (/^[\w-]{6,64}$/.test(id) && /^[\w-]{6,64}$/.test(flow) && Array.isArray(marks)) r[k] = [id, flow, +secs || 2, marks.filter(m => Array.isArray(m) && m.length === 4).map(m => m.map(Number))]; } return r; } catch (e) { return {}; } };
{ const st = voice.studio, box = $('studio'); st.wanted = store.get('studio') !== false; box.checked = st.wanted; let has = null;
  const say = () => { $('studioNote').textContent = has === null ? '' : !has ? 'ElevenLabs is not available here. The two ready-made stories still use your voices.' : !st.wanted ? '' : st.off ? (st.why === 'server_not_connected' ? 'Your ElevenLabs connector is not connected. Check Settings, then Connectors, in Claude.' : ['not_in_manifest', 'not_granted', 'approval_required', 'cancelled', 'consent_required', 'self_only', 'blocked_by_policy'].includes(st.why) ? 'ElevenLabs was not allowed. Reload this page to be asked again, or set the ElevenLabs connector’s tools to always allow in Claude’s settings.' : 'ElevenLabs had trouble (' + st.why + '), so Claude voices took over. It is tried again with the next story.') : 'Nova, Bolt and Pip use your ElevenLabs voices. Each new story spends ElevenLabs credits; replays reuse the recordings.'; };
  box.onchange = () => { st.wanted = box.checked; store.set('studio', box.checked); say(); }; st.onChange = say;
  if (SITE) { $('byline').textContent = 'Each question becomes a new episode, written and drawn by Claude. Finished stories are saved online, so they stay safe and play on any device opened with your private link. Watching one again makes nothing new. Removing one here removes it everywhere.'; const line = $('studioNote'), count = tellLeft = () => SITE.hello.then(h => { line.textContent = h.code === 'no_key' ? 'This page was opened without its private link, so new stories are off. Open the link you were given.' : h.code ? 'The website is not set up yet (' + h.code + ').' : `${h.stories ? h.left + ' of ' + h.limit + ' new stories left today.' : 'The Claude key has not been added yet, so new stories are off.'} ${!h.voices ? 'The ElevenLabs key has not been added yet, so new stories use this device’s own voice.' : st.off ? st.why === 'voice_key' ? 'ElevenLabs did not accept its key, so this device’s own voice took over.' : 'ElevenLabs had trouble (' + st.why + '), so this device’s own voice took over.' : ''}`; }); st.onChange = count; box.onchange = () => { st.wanted = box.checked; store.set('studio', box.checked); }; count(); SITE.hello.then(h => { if (h.voices) st.openDirect(SITE.speak); }); }
  else use('mcp').then(m => { has = !!m; if (m) st.open(m); say(); }); }
use('tts').then(t => { voice.setClaude(t); $('voiceNote').textContent = t ? '' : 'Claude voices are not available here, so the robots use this device’s own voices.'; });

// ---- voices for grown-ups
{ const mine = store.get('voices') || {}; for (const id of ['nova', 'bolt', 'pip', 'guest']) { if (['airy', 'buttery', 'glassy', 'rounded'].includes(mine[id])) voice.cast[id].voice = mine[id]; const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('select'), h = document.createElement('button'); b.textContent = id === 'guest' ? 'Guests' : names[id]; s.id = 'v-' + id; s.setAttribute('aria-label', b.textContent + ' voice'); for (const v of ['airy', 'buttery', 'glassy', 'rounded']) s.append(new Option(v[0].toUpperCase() + v.slice(1), v, false, voice.cast[id].voice === v)); s.onchange = () => { voice.cast[id].voice = mine[id] = s.value; store.set('voices', mine); }; h.textContent = 'Hear it'; h.onclick = () => { voice.stop(); voice.queue(id, id === 'guest' ? 'Hello, my darlings. Mind the craters.' : `Hello! I am ${names[id]}!`); }; d.append(b, s, h); $('voices').append(d); } }

// ---- microphone
// rec is there from the tap on the microphone until her words are known, and while it is, the robots keep quiet.
// unhear() is for when she chooses something else instead: the microphone goes off and what it heard is dropped.
function unhear() { if (!rec) return; const r = rec; rec = null; r.stop(); $('mic').classList.remove('on'); $('note').textContent = ''; ears.rest(); for (const p of stage.cast.values()) p.mood = 'happy'; }
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
$('mic').onclick = () => { if (rec) return enough(); spark.off(); quietly(); wake(); if (SITE && hears) return hear(); const no = () => { note('Tap the box, then the microphone on the keyboard, and say your question.', 'ears'); $('q').focus(); }; if (!Rec) return no();
  let heard = '', bad = false; rec = new Rec(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false; $('mic').classList.add('on'); $('note').textContent = ''; for (const p of stage.cast.values()) p.mood = 'surprised';
  rec.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(' '); $('q').value = heard; }; rec.onerror = e => { bad = e.error !== 'no-speech' && e.error !== 'aborted'; }; const me = rec; rec.onend = () => { if (rec !== me) return; rec = null; $('mic').classList.remove('on'); for (const p of stage.cast.values()) p.mood = 'happy'; if (bad) no(); else if (heard.trim().length > 2) submit(heard, $('mic')); else note('I did not hear that. Try again!', 'again'); };
  try { rec.start(); } catch (e) { rec = null; $('mic').classList.remove('on'); no(); } };
// On our own website the question is recorded and turned into words by ElevenLabs, because Safari's own dictation does not work from a Home Screen icon.
let hears = false; if (SITE) SITE.hello.then(h => { hears = !!h.voices && !!(navigator.mediaDevices && window.MediaRecorder); });
// again: this is the second go, right after Pip asked to hear it once more.
async function hear(again) {
  sound.ears = true; sound.loud(false); const where = body.dataset.view, mic = $('mic'), r = rec = SITE.listen(loud => { mic.style.setProperty('--v', Math.min(1, loud * 7).toFixed(2)); if (rec === r) ears.heard(loud); }); r.since = performance.now(); $('note').textContent = '';
  r.open.then(() => { if (rec !== r) return; mic.classList.add('on'); $('note').textContent = 'I am listening...'; ears.open(); }); // not before it really hears, or her first word is lost
  r.ended.then(talked => { if (rec && rec !== r) return; sound.ears = false; sound.loud(true); if (rec !== r) return; mic.classList.remove('on'); $('note').textContent = ''; ears.over(talked); if (talked) spark.from(mic); }); // she has finished talking: show that straight away, while the words are worked out
  let words; try { words = await r.words; } catch (e) { words = undefined; } if (rec !== r) return; rec = null; $('mic').classList.remove('on'); for (const p of [...stage.cast.values(), ...ears.crew.values()]) p.mood = 'happy'; if (body.dataset.view !== where) return;
  if (!(words && words.length > 2)) spark.drop();
  if (words === null) { note('The microphone is off. Tap the box and type, or ask a grown-up to allow the microphone.', 'ears'); return; }
  if (words && words.length > 2) { $('q').value = words; $('note').textContent = ''; return submit(words, mic); }
  if (words === undefined) { note('My ears are not working. Try again, or type your question.', 'ears'); return; }
  if (where === 'hand' && !r.heard) return prompting(); // she has not said anything yet, so now it helps to be told how
  if (again) { note('Tap the red microphone to try again.', 'what'); return; }
  // Pip asks her to say it again, and then listens by himself: she will answer him, not look for a button.
  const said = note('I did not hear that. Try again!', 'again'), mine = telling; await said; if (mine === telling && !rec && body.dataset.view === where && !document.hidden) hear(true);
}
// She is done, says a tap on the microphone or on Go! A second tap before she has said anything is an impatient finger, not the end.
function enough() { if (rec.heard === false && performance.now() - rec.since < 5000) return; rec.stop(); }
const submit = (q, by) => body.dataset.view === 'hand' ? aside(q, by) : ask(q, by);
$('form').onsubmit = e => { e.preventDefault(); if (rec) return enough(); wake(); // Go! while she is talking means she is done
  submit($('q').value); };
for (const t of ['But why?', 'What does that mean?', 'Show me again']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.say = t === 'Show me again' ? 'Show me again!' : t; b.onclick = () => aside(t, b); $('quick').append(b); }
$('back').onclick = goHome; $('home').onclick = goHome; $('hand').onclick = handUp; $('never').onclick = handDown; $('again').onclick = () => { const b = now.script.beats; watch({ ...now, beats: b }); };
$('skip').onclick = () => { if (dir.held) $('pause').click(); dir.skip(); };
$('pause').onclick = () => { const h = !dir.held; dir.hold(h); body.classList.toggle('held', h); handy(); $('pause').setAttribute('aria-label', h ? 'Play' : 'Pause'); sound.music(h ? 0 : 1, stage.place); };
// Grown-ups is press and hold, because removing a story in there removes it everywhere. Holding Enter or Space works too.
{ const g = $('grown'); let t = null, opened = false; const off = () => { clearTimeout(t); t = null; g.classList.remove('hold'); }, on = () => { if (t) return; opened = false; g.classList.add('hold'); t = setTimeout(() => { off(); opened = true; unhear(); quietly(); note(''); if (SITE) { SITE.ask(); tellLeft(); } $('sheet').showModal(); }, 1500); };
  g.onpointerdown = on; g.onpointerup = g.onpointerleave = g.onpointercancel = off; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on(); } }; g.onkeyup = off; g.oncontextmenu = e => e.preventDefault(); g.onclick = () => { if (!opened && body.dataset.view === 'home') { note('Grown-ups: press and hold that button.'); setTimeout(() => { if (/press and hold/.test($('note').textContent)) note(''); }, 3000); } }; }
$('retell').onclick = () => { wake(); readEnd(); };
$('q').addEventListener('focus', () => { unhear(); quietly(); });
for (const [id, way] of [['less', -1], ['more', 1]]) $(id).onclick = () => { browsing = true; const s = $('shelf'); s.scrollBy({ left: way * Math.max(200, s.clientWidth * .7), behavior: stage.calm ? 'auto' : 'smooth' }); };
const edges = () => { const s = $('shelf'); $('less').hidden = s.scrollLeft < 30; $('more').hidden = s.scrollLeft + s.clientWidth > s.scrollWidth - 30; }; $('shelf').addEventListener('scroll', edges, { passive: true });
// Sound needs one touch before it may start, and iPads only count it once the finger lifts, so every lift tries until sound is allowed.
// The first touch that is not on a button gets a hello, and so does the first one after she has been away for a while.
let met = false; addEventListener('pointerdown', e => { if (!met && body.dataset.view === 'home' && !e.target.closest('button,input,dialog')) e.stopPropagation(); }, true);
for (const lift of ['touchend', 'click']) addEventListener(lift, e => {
  wake(); if (met || rec) return; met = true; if (body.dataset.view !== 'home' || e.target.closest('button,input,dialog')) return;
  tell([['nova', 'Hello! What do you want to know? Tap the red microphone and ask me! Or tap a picture to watch a story.', $('mic')]]).then(() => { if (!voice.open && !rec) met = false; }); const p = stage.cast.get('nova'); p.act('wave');
}, { capture: true, passive: true });
 $('shut').onclick = () => { voice.stop(); $('sheet').close(); };

// ---- tickles on the home screen
const HI = { nova: ['I am Nova! What shall we find out today?', 'wave'], bolt: ['I am Bolt! That tickles!', 'dance'], pip: ['Oh. Hello. I am Pip.', 'wave'] };
$('stage').addEventListener('pointerdown', e => { wake(); const g = e.target.closest('.puppet'); if (!g || !['home', 'fin'].includes(body.dataset.view)) return; const p = stage.cast.get(g.dataset.id), h = HI[g.dataset.id]; sound.play('boing'); if (!p) return; p.mood = 'excited'; p.act(h ? h[1] : 'wobble'); if (!h || rec || body.dataset.view !== 'home') return; quietly(); dir.ahead = new Map(); dir.speak({ t: 'say', who: p.id, line: h[0] }).then(() => { p.mood = 'happy'; }); });
$('stage').addEventListener('pointermove', e => { if (body.dataset.view !== 'home') return; const x = (e.clientX / innerWidth - .5) * 2; for (const p of stage.cast.values()) p.look = [clamp(x * 1.6 - p.x / 420, -1, 1), clamp((e.clientY / innerHeight - .45) * 1.6, -1, 1)]; });

// Opened again after a while: back to the start of the shelf, with whatever other devices have added since.
let away = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { unhear(); away = Date.now(); return; } if (Date.now() - away < 30000) return; if (body.dataset.view === 'home') { toStart(); met = false; } if (SITE && Date.now() - away > 600000) SITE.refresh(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && body.dataset.view === 'show' && !dir.held) $('pause').click(); });
const ro = new ResizeObserver(() => { stage.fit(); settle(); edges(); }); ro.observe($('stage'));
let last = performance.now(), idle = 3;
const frame = t => { const dt = Math.min(.05, (t - last) / 1000); last = t; const frozen = dir.held && (body.dataset.view === 'show' || body.dataset.view === 'hand'); dir.tick(dt); ears.update(dt, voice.asideNow()); spark.update(dt); if (spark.on && ['home', 'hand'].includes(body.dataset.view)) for (const p of stage.cast.values()) p.look = [clamp((spark.x / innerWidth - .5) * 2 - p.x / 300, -1, 1), -1]; if (!frozen) for (let k = 0, n = dt > .02 ? 2 : 1; k < n; k++) stage.update(dt / n);
  if (body.dataset.view === 'home' && !rec && (idle -= dt) < 0) { idle = 3 + Math.random() * 4; const p = [...stage.cast.values()][Math.floor(Math.random() * 3)]; if (p && !p.talk) p.act(['jump', 'wave', 'wobble', 'dance', 'spin', 'nod'][Math.floor(Math.random() * 6)]); }
  requestAnimationFrame(frame); };
clubhouse(true); stage.layout(true); drawShelf(); requestAnimationFrame(frame);
window.wb = { spark, stage, dir, voice, sound, ask, watch }; // for poking at from the console
}
