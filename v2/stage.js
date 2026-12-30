// The set: places, vehicles, picture board, camera and confetti.
const FLOOR = 640;
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4242);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const R = (x, y, w, h, f, r = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const C = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const P = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const E = (x, y, rx, ry, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
const sky = (a, b, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>` + R(-1600, -1500, 3200, 2160, `url(#${id})`);
const ground = (f, edge, y = FLOOR - 60) => R(-1600, y, 3200, 1400, f) + (edge ? R(-1600, y, 3200, 12, edge) : '');
const hills = (y, a, f, n = 5, ph = 0) => { let d = `M-1600 ${y}`; const w = 3200 / n; for (let i = 0; i < n; i++) d += `q${w / 2} ${-a * (1 + .5 * Math.sin(i * 2.3 + ph)) * 2} ${w} 0`; return P(d + 'V1500H-1600Z', f); };
const puff = (x, y, s, f = '#fff', o = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}">` + P('M-70 20C-104 20 -104 -22 -70 -24C-72 -62 -22 -72 -6 -46C16 -76 66 -58 58 -22C98 -24 98 20 64 20Z', f) + '</g>';
const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})">` + P('M-13 0L-9 -110L9 -110L13 0Z', '#7a4422') + C(0, -165, 74, a) + C(-46, -120, 44, a) + C(48, -122, 46, a) + C(-22, -188, 34, b) + C(-52, -132, 20, b) + '</g>';
const pine = (x, y, s, f, g) => `<g transform="translate(${x} ${y}) scale(${s})">` + R(-9, -34, 18, 36, '#6b3d22') + P('M0 -230L58 -122L34 -122L78 -32L-78 -32L-34 -122L-58 -122Z', f) + P('M0 -230L58 -122L34 -122L78 -32L22 -32Z', g) + '</g>';

const PLACES = {
  clubhouse: { amb: 'motes', key: 0, art: () => R(-1600, -1500, 3200, 2160, '#ffca3a') + many(24, i => R(-1600 + i * 136, -1500, 5, 2100, '#f5b41f')) +
    `<g transform="translate(0 0)">` + C(0, 235, 172, '#e2701f') + C(0, 235, 150, '#33b8c9') + `<g clip-path="url(#porthole)">` + puff(-60, 210, .8) + puff(92, 176, .5) + P('M-160 330Q-70 250 10 320Q80 262 170 330V420H-170Z', '#4cc26a') + '</g>' + R(-7, 85, 14, 300, '#e2701f') + R(-150, 228, 300, 14, '#e2701f') + '<defs><clipPath id="porthole"><circle cx="0" cy="235" r="150"/></clipPath></defs></g>' +
    // shelf with treasures
    R(-560, 318, 250, 18, '#c65416', 6) + R(-544, 336, 14, 34, '#a8430d') + R(-340, 336, 14, 34, '#a8430d') + many(6, i => R(-546 + i * 23, 318 - 72 - (i % 3) * 12, 19, 72 + (i % 3) * 12, ['#ff4f6d', '#fff3d6', '#1f78f0', '#25ad55', '#8245e6', '#fff3d6'][i], 3)) + C(-366, 278, 38, '#33b8c9') + P('M-396 268q22 -20 36 -4q-4 22 20 20q8 14 -8 28', '#4cc26a') + R(-372, 312, 12, 8, '#7a3410') +
    // chalkboard with a big question
    R(318, 128, 262, 196, '#c65416', 12) + R(332, 142, 234, 168, '#1e5b52', 6) + `<text x="446" y="272" font-size="142" text-anchor="middle" fill="#fdf6e3" font-family="Titan One, Arial Rounded MT Bold, sans-serif">?</text>` + P('M362 176l26 12M528 268l-22 -14M366 282l22 -16', 'none', 'stroke="#ffd43b" stroke-width="7" stroke-linecap="round"') +
    // bunting
    P('M-1100 20Q-550 130 0 26Q550 130 1100 20', 'none', 'stroke="#a8430d" stroke-width="6"') + many(18, i => { const x = -1020 + i * 120, k = ((x + 1100) % 1100) / 1100, y = 24 + 4 * k * (1 - k) * 54; return P(`M${x - 28} ${y}h56l-28 54z`, ['#ff4f6d', '#fff', '#33b8c9', '#8245e6'][i % 4]); }) +
    ground('#e2701f', '#b9500f') + many(16, i => P(`M${-1500 + i * 200} 592L${-2100 + i * 280} 1400`, 'none', 'stroke="#c65a14" stroke-width="5"')) + E(0, 690, 480, 66, '#ff4f6d') + E(0, 690, 400, 50, '#ff7d90') + E(0, 690, 300, 34, '#ffb3bd') },
  space: { amb: 'stars', key: 5, art: () => sky('#120a3a', '#3b2a8c', 'sp') + many(130, () => C(-1500 + rnd() * 3000, -900 + rnd() * 1450, 1 + rnd() * 3.4, '#fff', `opacity="${(.3 + rnd() * .7).toFixed(2)}"`)) + C(-430, 150, 92, '#ff8f5a') + P('M-518 122Q-430 164 -340 128L-338 152Q-430 192 -522 148Z', '#ffb98a') + E(-430, 152, 158, 24, 'none', 'stroke="#ffe0a3" stroke-width="13" transform="rotate(-14 -430 152)"') + C(520, 60, 46, '#4ad0c8') + C(505, 48, 12, '#2fb0aa') + C(536, 74, 9, '#2fb0aa') + hills(FLOOR - 30, 34, '#8d86c9', 6) + ground('#aaa3e0', '', FLOOR - 40) + many(14, i => E(-1300 + i * 200 + (i % 3) * 40, 650 + (i % 4) * 60, 58, 14, '#8d86c9') + E(-1300 + i * 200 + (i % 3) * 40, 654 + (i % 4) * 60, 48, 10, '#c4bef0')) },
  garden: { amb: 'motes', key: 0, art: () => sky('#4fc3ee', '#c9f1f5', 'ga') + C(430, 90, 74, '#ffd93b') + puff(-400, 110, 1.3) + puff(160, 60, .9) + hills(520, 60, '#8fdc7a', 4) + hills(570, 40, '#5fc75c', 6, 2) + tree(-560, 590, 1.2, '#2fa04e', '#58c56e') + tree(620, 596, 1.4, '#2fa04e', '#58c56e') + ground('#46b14c', '#6cd06a') + many(40, i => { const x = -1400 + i * 72, y = 606 + (i % 5) * 11; return P(`M${x} ${y}q-3 -20 0 -34`, 'none', 'stroke="#2f8a39" stroke-width="5"') + many(5, k => E(x + 11 * Math.cos(k * 1.257), y - 40 + 11 * Math.sin(k * 1.257), 8, 8, ['#ff7fab', '#fff', '#ffb02e', '#b88cff'][i % 4])) + C(x, y - 40, 7, '#ffe14d'); }) },
  forest: { amb: 'motes', key: 3, art: () => sky('#1f7a6b', '#a7e0a8', 'fo') + many(14, i => pine(-1300 + i * 200, 560, 1.7, '#2f9270', '#2f9270')) + many(9, i => pine(-1200 + i * 300, 590, 2, '#1d6b50', '#175a43')) + ground('#7a5a34', '#5fae4b') + tree(-520, 620, 2, '#1f8a4a', '#3cad62') + tree(590, 620, 2.1, '#1f8a4a', '#3cad62') + many(12, i => P(`M${-900 + i * 170} 700c0 -12 20 -12 20 0z`, '#ff5a5a') + R(-896 + i * 170, 699, 12, 16, '#fff1dc', 4)) },
  ocean: { amb: 'bubbles', key: 2, art: () => sky('#1fb6d9', '#0b4f94', 'oc') + many(6, i => P(`M${-900 + i * 340} -900l110 0l${160} 1500l-230 0z`, '#fff', 'opacity=".07"')) + hills(540, 60, '#0d6aa6', 5) + ground('#f3cf8a', '#ffe2a8', FLOOR - 40) + many(18, i => { const x = -1300 + i * 160 + (i % 2) * 50, h = 90 + (i % 4) * 50; return P(`M${x} 640q-26 ${-h / 3} 0 ${-h * .66}t0 ${-h * .66}`, 'none', `stroke="${i % 2 ? '#1fa883' : '#17875f'}" stroke-width="17" stroke-linecap="round"`); }) + P('M-620 640c-10 -90 -60 -80 -60 -140m60 90c0 -60 50 -70 44 -130m-44 180c10 -60 70 -60 86 -110', 'none', 'stroke="#ff6f7d" stroke-width="24" stroke-linecap="round"') + P('M600 640c-10 -90 -60 -80 -60 -140m60 90c0 -60 50 -70 44 -130m-44 180c10 -60 70 -60 86 -110', 'none', 'stroke="#ff9f43" stroke-width="24" stroke-linecap="round"') },
  lab: { amb: 'bubbles', key: 4, art: () => R(-1600, -1500, 3200, 2160, '#19a7a0') + many(26, i => many(8, k => R(-1590 + i * 124, -400 + k * 124, 118, 118, (i + k) % 2 ? '#1fb3ac' : '#17a099', 6))) + R(-620, 170, 330, 16, '#0b6660') + [['#ff4f6d', -580], ['#ffd43b', -480], ['#b88cff', -380]].map(([f, x]) => P(`M${x - 12} 80h24v30l28 58h-80l28 -58z`, '#d8fbf7') + P(`M${x - 24} 138h48l16 30h-80z`, f)).join('') + R(300, 90, 300, 220, '#0b6660', 16) + R(316, 106, 268, 188, '#0a2f3f', 8) + P('M330 210h50l22 -60l34 110l26 -78l18 28h90', 'none', 'stroke="#5dffb0" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"') + ground('#f4efe2', '#0b6660') + many(18, i => R(-1500 + i * 190, 592, 95, 40, '#e0d8c4') + R(-1405 + i * 190, 632, 95, 60, '#e0d8c4')) },
  underground: { amb: 'motes', key: 2, art: () => R(-1600, -1500, 3200, 2160, '#8a4a2b') + hills(60, 50, '#74391f', 5) + hills(260, 60, '#5e2c18', 4, 1) + hills(440, 50, '#4a2013', 6, 2) + many(26, i => E(-1400 + i * 118, 60 + (i * 137) % 440, 20 + i % 4 * 8, 14 + i % 3 * 6, ['#a86441', '#c98a5e', '#693520'][i % 3])) + [[-520, 190, '#43e0d0'], [470, 130, '#ff8ad4'], [560, 380, '#ffd43b'], [-430, 420, '#9d8bff']].map(([x, y, f]) => `<g transform="translate(${x} ${y})">` + P('M-34 26L-22 -30L-4 24L8 -54L26 22L44 -18L52 28Z', f) + P('M8 -54L26 22L4 26Z', '#fff', 'opacity=".45"') + '</g>').join('') + ground('#3a1a10', '#5e2c18') },
  city: { amb: 'clouds', key: 0, art: () => sky('#ff9e6d', '#ffe3a8', 'ci') + C(-300, 160, 80, '#fff2c4') + many(18, i => R(-1500 + i * 170, 220 - (i * 73) % 170, 150, 500, '#f0a07a')) + many(14, i => { const x = -1400 + i * 212, h = 260 + (i * 97) % 190; return R(x, 590 - h, 168, h, ['#d1495b', '#2e6f95', '#edae49', '#3d8f7c'][i % 4], 6) + many(12, k => R(x + 22 + (k % 3) * 46, 614 - h + Math.floor(k / 3) * 54, 28, 32, (i + k) % 3 ? '#fff0c2' : '#5b3a57', 4)); }) + ground('#5d5470', '#f3e7d3') + many(14, i => R(-1400 + i * 220, 720, 110, 12, '#ffe28a', 6)) },
  kitchen: { amb: 'motes', key: 4, art: () => R(-1600, -1500, 3200, 2160, '#ff8a7a') + many(26, i => many(4, k => R(-1590 + i * 100, 220 + k * 92, 94, 86, (i + k) % 2 ? '#fff4ea' : '#ffe0d2', 5))) + R(-1600, 190, 3200, 18, '#c2493c') + many(8, i => P(`M${-620 + i * 180} 24v44`, 'none', 'stroke="#6b2a2a" stroke-width="7"') + (i % 2 ? P(`M${-660 + i * 180} 68h80v40q0 26 -40 26t-40 -26z`, '#33b8c9') : C(-620 + i * 180, 112, 44, '#5b5170') + C(-620 + i * 180, 112, 32, '#7a6f94'))) + R(330, 330, 270, 270, '#eef1f6', 14) + R(356, 420, 218, 150, '#3a3350', 12) + R(374, 438, 182, 108, '#ff9a3d', 8) + many(4, i => C(372 + i * 62, 376, 17, '#c2493c')) + ground('#5b3a57', '#c2493c') + many(18, i => P(`M${-1500 + i * 180} 660l90 -40l90 40l-90 40z`, '#6d4869')) },
  snow: { amb: 'snow', key: 5, art: () => sky('#3d5cc4', '#c4e4ff', 'sn') + P('M-1600 560L-900 120L-560 420L-200 60L240 480L560 180L1000 520L1600 260V900H-1600Z', '#8fb4ea') + P('M-900 120L-1010 190L-940 230L-880 190L-800 240L-812 200ZM-200 60L-300 150L-220 170L-170 140L-90 190L-78 176ZM560 180L486 238L560 262L620 230L664 262Z', '#fff') + many(9, i => pine(-1200 + i * 290, 590, 1.1, '#2b7a8c', '#22697a') + P(`M${-1200 + i * 290} 337l30 58q-30 16 -60 0z`, '#fff')) + ground('#f6fbff', '#d4e8fb') + hills(700, 20, '#e2f0fd', 4, 2) },
  desert: { amb: 'motes', key: 2, art: () => sky('#ff7d5c', '#ffd98a', 'de') + C(280, 170, 110, '#fff0b8') + P('M-1600 560V330H-900L-850 300H-600L-560 420H-420V560ZM560 560L600 260H820L860 300H1600V560Z', '#c9553f') + hills(560, 60, '#eb9a52', 4, 1) + ground('#f6bf69', '#ffd98a') + [[-560, 1.2], [610, 1.5]].map(([x, s]) => `<g transform="translate(${x} 612) scale(${s})">` + P('M0 0V-190M0 -70H-50V-130M0 -96H50V-160', 'none', 'stroke="#2f9a62" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"') + C(0, -212, 13, '#ff5d9e') + '</g>').join('') },
  body: { amb: 'bubbles', key: 3, art: () => R(-1600, -1500, 3200, 2160, '#ff7e8f') + many(5, i => P(`M-1600 ${-40 + i * 130}Q-800 ${-150 + i * 130} 0 ${-20 + i * 130}T1600 ${-50 + i * 130}V${30 + i * 130}Q800 ${120 + i * 130} 0 ${50 + i * 130}T-1600 ${40 + i * 130}Z`, i % 2 ? '#f0596f' : '#ff94a1')) + many(16, i => { const x = -1300 + i * 170, y = 60 + (i * 149) % 420; return E(x, y, 50, 40, '#d93650') + E(x, y, 28, 20, '#b92540'); }) + ground('#c22c49', '#ff94a1') + hills(660, 22, '#d63a57', 9) },
  sky: { amb: 'clouds', key: 5, art: () => sky('#2f8fe8', '#c8efff', 'sk') + C(430, 80, 86, '#ffdc42') + P('M-900 700A620 620 0 0 1 340 700', 'none', 'stroke="#ff5a5f" stroke-width="26"') + P('M-874 700A594 594 0 0 1 314 700', 'none', 'stroke="#ffc233" stroke-width="26"') + P('M-848 700A568 568 0 0 1 288 700', 'none', 'stroke="#3cc46b" stroke-width="26"') + P('M-822 700A542 542 0 0 1 262 700', 'none', 'stroke="#6d5cf0" stroke-width="26"') + puff(-500, 300, 1.8) + puff(560, 330, 1.5) + many(14, i => puff(-1400 + i * 215, 650 + (i % 2) * 26, 2.1, i % 2 ? '#e3f5ff' : '#fff')) + ground('#fff', '', 660) },
  farm: { amb: 'clouds', key: 0, art: () => sky('#58c7f0', '#fff1c4', 'fa') + puff(-240, 100, 1.2) + puff(360, 60, .9) + hills(520, 50, '#ffd35c', 4) + hills(560, 34, '#7bc74d', 5, 1) + `<g transform="translate(-500 596)">` + R(-120, -190, 240, 190, '#d8382e') + P('M-140 -184L-96 -280L0 -326L96 -280L140 -184Z', '#7b2a3a') + R(-50, -120, 100, 120, '#fff3e0', 4) + P('M-46 -116L46 -4M46 -116L-46 -4', 'none', 'stroke="#d8382e" stroke-width="10"') + C(0, -232, 26, '#fff3e0') + '</g>' + ground('#6ab43f', '#94d864') + many(24, i => R(-1500 + i * 130, 540, 18, 82, '#fff', 6)) + R(-1600, 558, 3200, 14, '#fff') + R(-1600, 588, 3200, 14, '#fff') },
};

const RIDES = {
  rocket: { sky: ['#150b42', '#5a34b8'], fleck: '#fff', back: P('M-330 90L-420 190L-270 150ZM-330 -90L-420 -190L-270 -150Z', '#ff4f6d') + P('M-340 -106C-160 -190 160 -170 380 0C160 170 -160 190 -340 106Z', '#fff6e8') + P('M-340 40C-100 100 160 90 372 8C160 170 -160 190 -340 106Z', '#e6d5e8') + P('M250 -84C310 -56 350 -26 380 0C350 26 310 56 250 84C280 30 280 -30 250 -84Z', '#ff4f6d') + R(-262, -92, 460, 150, '#33b8c9', 75), front: P('M-262 -17V-17A75 75 0 0 0 -187 58H123A75 75 0 0 0 198 -17V26C198 80 150 110 60 118H-150C-230 112 -262 80 -262 26Z', '#fff6e8') + many(3, i => C(-150 + i * 118, 88, 11, '#ffc21a')), flame: true },
  submarine: { sky: ['#1cb2d6', '#0a4688'], fleck: '#c9f6ff', back: R(-60, -196, 120, 100, '#ffc21a', 20) + P('M20 -190V-250H90', 'none', 'stroke="#f09a00" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"') + E(0, 0, 370, 150, '#ffc21a') + P('M-370 0A370 150 0 0 0 370 0Z', '#f0a400') + P('M-350 0L-450 -90V90Z', '#ff4f6d') + R(-262, -92, 480, 150, '#0e5fa3', 75), front: P('M-262 -17A75 75 0 0 0 -187 58H143A75 75 0 0 0 218 -17L300 40Q180 140 0 142Q-200 140 -300 60Z', '#f0a400') },
  balloon: { sky: ['#3fa9f0', '#d3f3ff'], fleck: '#fff', back: P('M0 -520C200 -520 280 -390 250 -290C224 -210 150 -170 120 -130H-120C-150 -170 -224 -210 -250 -290C-280 -390 -200 -520 0 -520Z', '#ff4f6d') + P('M0 -520C90 -520 110 -390 100 -290C92 -210 64 -170 50 -130H-50C-64 -170 -92 -210 -100 -290C-110 -390 -90 -520 0 -520Z', '#ffd43b') + P('M-120 -130L-190 20M120 -130L190 20', 'none', 'stroke="#8a4b25" stroke-width="7"'), front: P('M-226 10H226L190 150Q0 176 -190 150Z', '#c98b4a') + R(-236, -4, 472, 28, '#8a4b25', 14) + many(3, i => R(-200, 46 + i * 32, 400, 7, '#a86a2e', 3)) },
  digger: { sky: ['#6b3520', '#2e130a'], fleck: '#c98a5e', back: P('M250 -84L430 0L250 104Z', '#c9d2de') + P('M282 -66L300 82M330 -44L346 58M376 -24L386 36', 'none', 'stroke="#8893a5" stroke-width="13"') + R(-330, -120, 590, 230, '#ffa41b', 44) + R(-262, -92, 460, 140, '#fff0cf', 40), front: P('M-262 20H198V48Q198 48 260 30V84Q260 120 216 120H-286Q-330 120 -330 76V20Z', '#ffa41b') + R(-330, 118, 560, 62, '#3b2f45', 31) + many(5, i => C(-280 + i * 114, 149, 21, '#7e7190')) },
};

// There are only three seats, so a guest who comes along hangs on underneath: where the rope ladder is tied on, how far back the wind blows it, and its length.
const HANG = { rocket: [-130, 96, 36, 98], submarine: [-110, 128, 34, 88], balloon: [-226, 14, 17, 52], digger: [-292, 64, 52, 60] };

class Stage {
  constructor(svg) {
    this.svg = svg; this.t = 0; this.cam = { x: 0, y: 0, z: 1 }; this.camTo = { x: 0, y: 0, z: 1 }; this.bits = []; this.pics = []; this.shakeT = 0; this.cast = new Map();
    el('rect', { x: -900, y: -1500, width: 1800, height: 1504 }, el('clipPath', { id: 'ground' }, el('defs', {}, svg))); // what is below the floor while digging
    this.world = el('g', {}, svg);
    this.backG = el('g', {}, this.world); this.propG = el('g', {}, this.world); this.ambG = el('g', {}, this.world); this.realG = el('g', { 'pointer-events': 'none' }, this.world); this.castG = el('g', {}, this.world); this.fxW = el('g', { 'pointer-events': 'none' }, this.world);
    this.rideG = el('g', {}, svg); this.boardG = el('g', {}, svg); this.fxG = el('g', { 'pointer-events': 'none' }, svg);
    this.iris = el('path', { fill: INK, 'fill-rule': 'evenodd', 'pointer-events': 'none' }, svg); this.irisR = 1; this.irisTo = 1; this.lift = this.liftTo = 0;
    this.fit(); this.setPlace('clubhouse');
  }
  fit() {
    const r = this.svg.getBoundingClientRect(), a = (r.width || 4) / (r.height || 3);
    if (a >= 1) { this.H = 800; this.W = 800 * a; this.top = 0; } else { this.W = 800; this.H = 800 / a; this.top = (800 - this.H) * .62; }
    this.wide = a >= 1; this.layout();
  }
  // The opening titles: a turning sunburst, and the show's name bouncing in letter by letter.
  titles(on) {
    if (this.card) { this.card.g.remove(); this.card = null; } if (!on) return;
    const g = el('g', {}); this.world.insertBefore(g, this.castG); g.innerHTML = R(-1600, -1500, 3200, 3000, '#ffd43b') + `<g class="rays">${many(12, i => `<path d="M0 0L${(1900 * Math.cos(i * Math.PI / 6)).toFixed(0)} ${(1900 * Math.sin(i * Math.PI / 6)).toFixed(0)}L${(1900 * Math.cos((i + .5) * Math.PI / 6)).toFixed(0)} ${(1900 * Math.sin((i + .5) * Math.PI / 6)).toFixed(0)}Z" fill="#ffb91f"/>`)}</g>` + E(0, 900, 1500, 330, '#ff4f6d') + E(0, 922, 1500, 330, '#e23a5b');
    this.card = { g, rays: g.querySelector('.rays'), letters: null, t: 0 };
  }
  logo() {
    const c = this.card; if (!c) return; c.letters = []; const size = Math.min(150, this.W * .116), cols = ['#8245e6', '#1f78f0', '#25ad55', '#ff4f6d'], all = [...'WUNDERBOTS'].map((ch, i) => { const g = el('g', {}, c.g), t = el('text', { 'font-size': size, 'text-anchor': 'middle', fill: '#fff', stroke: cols[i % 4], 'stroke-width': size * .2, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-family': '"Titan One","Arial Rounded MT Bold",sans-serif' }, g); t.textContent = ch; return { g, w: t.getComputedTextLength() + size * .055 }; });
    let x = -all.reduce((a, l) => a + l.w, 0) / 2; for (const l of all) { l.x = x + l.w / 2; x += l.w; l.k = 0; l.v = 0; l.at = c.t + c.letters.length * .06; c.letters.push(l); }
    c.y = this.wide ? 235 : 190;
  }
  setPlace(id, scenery) {
    this.place = PLACES[id] ? id : 'garden'; this.backG.innerHTML = PLACES[this.place].art(); // fixed art from this file only
    this.propG.textContent = ''; this.pics = this.pics.filter(p => p.kind !== 'prop');
    if (scenery && Array.isArray(scenery.parts)) { const s = this.wide ? 1.5 : 1.2, g = el('g', { transform: `translate(${-200 * s} ${FLOOR - 50 - 300 * s}) scale(${s})` }, this.propG); const p = new Picture(scenery, g); p.kind = 'prop'; this.pics.push(p); }
    this.ambG.textContent = ''; const kind = PLACES[this.place].amb, n = { stars: 26, bubbles: 26, motes: 20, snow: 60, clouds: 5 }[kind];
    this.amb = Array.from({ length: n }, () => { const o = { kind, x: (Math.random() - .5) * 1900, y: this.top + Math.random() * 700, r: 3 + Math.random() * 7, p: Math.random() * 9 };
      if (kind === 'clouds') { o.n = el('g', {}, this.ambG); o.n.innerHTML = puff(0, 0, .5 + Math.random() * .5, '#fff', .75); o.y = this.top + 40 + Math.random() * 240; }
      else o.n = el('circle', { r: kind === 'bubbles' ? o.r * 1.6 : kind === 'stars' ? o.r * .55 : o.r * .8, fill: kind === 'bubbles' ? 'none' : '#fff', stroke: kind === 'bubbles' ? '#fff' : 'none', 'stroke-width': 3, opacity: .6 }, this.ambG); return o; });
  }
  addActor(spec, fromX) { const old = this.cast.get(spec.id); if (old) old.g.remove(); const p = new Puppet(spec, this.castG); p.emit = (kind, q) => this.fx(kind, q); p.onland = () => this.hands && this.hands.sound.play('boing', .4); p.x = p.tx = fromX === undefined ? 0 : fromX; p.y = p.ty = FLOOR; this.cast.set(spec.id, p); this.layout(); return p; }
  dropGuest() { const g = this.cast.get('guest'); if (g) { g.g.remove(); this.cast.delete('guest'); this.layout(); } }
  // Little bits thrown up by what a character is doing: dust, dirt, bubbles, crumbs.
  fx(kind, p) {
    if (this.ride || this.calm) return;
    const one = (n, o) => this.bits.push({ kind: 'fx', n, x: p.x + (p.s.go || 0), y: p.y, vx: 0, vy: 0, g: 0, s0: 1, s1: 1, t: 0, life: .8, ...o }), r = (a, b) => a + Math.random() * (b - a), d = p.action ? p.action.dir : 1, k = p.size, tall = p.spec.h * k;
    const ball = (f, rr, o) => one(el('circle', { r: rr, fill: f }, this.fxW), o);
    if (kind === 'dust') for (let i = 0; i < 6; i++) ball('#fff', r(9, 18), { vx: r(-130, 130), vy: r(-60, -10), s0: .5, s1: 1.7, life: .6, o: .7 });
    else if (kind === 'dirt') for (const s of [-1, 1]) ball(['#8a5a33', '#6f4526', '#a8713f'][Math.floor(r(0, 3))], r(6, 13), { vx: s * r(90, 260), vy: r(-420, -220), g: 1000, life: .9, y: p.y - 14 });
    else if (kind === 'bubble') one(el('circle', { r: r(6, 14), fill: 'none', stroke: '#fff', 'stroke-width': 3 }, this.fxW), { y: p.y - tall * r(.4, .9), vx: r(-30, 30), vy: r(-130, -70), life: 1.2, o: .8 });
    else if (kind === 'crumb') ball(['#e2a45a', '#c9803a', '#ffd9a0'][Math.floor(r(0, 3))], r(4, 7), { y: p.y - tall * .42, vx: r(-90, 90), vy: r(-150, -40), g: 700, life: .7 });
    else if (kind === 'wind') one(el('path', { d: 'M0 0q22 -14 44 0t44 0', fill: 'none', stroke: '#fff', 'stroke-width': 7, 'stroke-linecap': 'round', transform: '' }, this.fxW), { x: p.x + d * 70, y: p.y - tall * r(.35, .65), vx: d * r(420, 640), life: .7, o: .8 });
    else if (kind === 'ball') ball('#ff4f6d', 17, { x: p.x + d * 90, y: p.y - tall * .6, vx: d * 560, vy: -330, g: 700, life: 1.4 });
    else if (kind === 'zzz') { const n = el('text', { 'font-size': 46, fill: '#fff', stroke: INK, 'stroke-width': 7, 'paint-order': 'stroke', 'font-family': '"Titan One","Arial Rounded MT Bold",sans-serif' }, this.fxW); n.textContent = 'z'; one(n, { x: p.x + 60, y: p.y - tall * .9, vx: 34, vy: -70, s0: .5, s1: 1.4, life: 1.5 }); }
  }
  layout(snap) {
    if (!this.cast || !this.cast.size) return;
    const gu = this.cast.get('guest'), U = Math.min(this.W, 1180) / 1000, board = !!this.board || !!this.asking || !!this.real, big = (this.wide ? 1.04 : .92) * (this.real ? .8 : 1);
    const X = gu ? { nova: -330, bolt: -128, pip: 42, guest: 290 } : { nova: -265, bolt: 0, pip: 245 }, deep = { nova: -6, bolt: 16, pip: 34, guest: 6 };
    const k = this.crowd ? .8 : 1;
    for (const [id, p] of this.cast) { p.room = this.W / 2; p.tx = X[id] * U * k; p.ty = FLOOR + deep[id] + (board ? -14 - deep[id] * .6 : 0); p.tsize = big * (board ? (this.wide ? .66 : .74) : 1) * (this.small || 1); if (snap) { p.x = p.tx; p.y = p.ty; p.size = p.tsize; } }
  }
  showBoard(pic) {
    this.hideBoard(true);
    const s = this.wide ? Math.min(1.32, this.W * .62 / 400) : 1.72, w = 400 * s, h = 300 * s, bottom = this.wide ? 442 : 430, bg = paint(pic.bg, '#bfe9f5');
    const g = el('g', {}, this.boardG), x = -w / 2, y = bottom - h;
    const id = 'bd' + Date.now(), cp = el('clipPath', { id }, g); el('rect', { width: 400, height: 300, rx: 14 }, cp);
    for (const k of [-1, 1]) el('path', { d: `M${k * w * .36} ${y}V-1400`, stroke: '#fff6e8', 'stroke-width': 8 }, g);
    el('rect', { x: x - 15, y: y - 9, width: w + 30, height: h + 30, rx: 30, fill: INK, opacity: .3 }, g);
    el('rect', { x: x - 17, y: y - 17, width: w + 34, height: h + 34, rx: 30, fill: '#fff6e8' }, g);
    const v = el('g', { transform: `translate(${x} ${y}) scale(${s})` }, g); el('rect', { width: 400, height: 300, rx: 14, fill: bg }, v);
    const inner = el('g', { 'clip-path': `url(#${id})` }, v), p = new Picture(pic, inner); p.kind = 'board'; this.pics.push(p);
    this.board = { g, k: 0, v: 0, to: 1 }; this.layout();
  }
  hideBoard(now) { const b = this.board; if (!b) return; this.board = null; this.layout(); if (now) { b.g.remove(); this.pics = this.pics.filter(p => p.kind !== 'board'); } else { b.to = 0; this.leaving = b; } }
  // Out of the cartoon and into the real world: a photograph fills the screen, and everyone stands in front of it looking up.
  // A photo of about the same shape as the screen fills it. Any other is shown whole, with its own colours blurred behind it.
  showReal(ph) {
    this.hideReal(); this.hideBoard(true); const g = this.realG, near = (this.W / this.H) / (ph.w / ph.h), fill = near > .74 && near < 1.35, pic = (href, x, y, w, h, how, into) => el('image', { href, x, y, width: w, height: h, preserveAspectRatio: 'xMidYMid ' + how }, into);
    const W = this.W * 1.16, H = this.H * 1.16; pic(ph.blur, -W / 2, this.top - this.H * .08, W, H, 'slice', g);
    const move = el('g', {}, g), top = this.top + (this.wide ? 14 : 100), tall = FLOOR - (this.wide ? 60 : 100) - top, k = Math.min(this.W / ph.w, tall / ph.h), w = ph.w * k, h = ph.h * k, y = top + (tall - h) / 2;
    if (fill) pic(ph.url, -this.W / 2 - 8, this.top - 8, this.W + 16, this.H + 16, 'slice', move); else { el('rect', { x: -w / 2 - 6, y: y - 6, width: w + 12, height: h + 12, fill: '#fff' }, move); pic(ph.url, -w / 2, y, w, h, 'meet', move); }
    this.real = { move, t: 0, y: fill ? this.top + this.H * .45 : y + h / 2 }; this.camTo = { x: 0, y: 0, z: 1 }; this.cam = { x: 0, y: 0, z: 1 }; this.layout(true);
  }
  hideReal() { if (!this.real) return; this.real = null; this.realG.textContent = ''; this.layout(true); }
  focus(id) {
    const p = this.cast.get(id), up = !!(this.board || this.real);
    for (const q of this.cast.values()) { q.lookLock = true; if (!p || q === p) { q.look = [p && up ? 0 : (this.cast.get('guest') && q.id !== 'guest' ? .45 : q.id === 'guest' ? -.45 : 0), up && Math.sin(this.t) > .2 ? -.9 : 0]; q.lookLock = false; } else q.look = up ? [clamp(-q.tx / 260, -1, 1), -1] : [Math.sign(p.tx - q.tx) * .95, clamp((p.spec.h < 170 ? .4 : 0), -1, 1)]; }
    if (p) p.pointDir = up ? (p.tx > 0 ? -1 : 1) : p.tx > 0 ? -1 : 1;
    this.camTo = p && !up ? this.frame(p.tx) : { x: 0, y: 0, z: 1 };
  }
  // Lean in towards whoever is talking, but never so far that somebody else falls out of the picture.
  frame(x) {
    let l = 0, r = 0; for (const q of this.cast.values()) { const h = (q.spec.w / 2 + 46) * q.tsize; l = Math.min(l, q.tx - h); r = Math.max(r, q.tx + h); }
    const half = this.W / 2, z = clamp(half / Math.max(-l, r, 1), 1, 1.085), k = 1.9 * z - 1; // the picture moves left by k for each unit of camera x
    return { x: clamp(x * .3, Math.min(0, (r * z - half) / k), Math.max(0, (half + l * z) / k)), y: (this.wide ? 16 : 10) * (z - 1) / .085, z };
  }
  letGo() { for (const p of this.cast.values()) if (p.carry) { p.carry = null; p.drop = 1; } if (this.hands && this.hands.grip && this.hands.grip.p) this.hands.grip = null; }
  // Everyone scampers out of the picture on the right, or in from the left.
  leave() { this.letGo(); this.camTo = { x: 0, y: 0, z: 1 }; for (const p of this.cast.values()) { p.hurry = true; p.tx = this.W / 2 + 260 + p.tx * .4; } }
  arrive() { let i = 0; for (const p of this.cast.values()) { p.hurry = true; p.x = -this.W / 2 - 160 - (this.cast.size - i++) * 60; } }
  pop(word, id) {
    if (this.asking) return;
    const p = this.cast.get(id), W2 = this.W / 2, x = clamp(p ? p.tx * .8 : 0, -W2 + 190, W2 - 190), y = this.wide ? 170 : 210, g = el('g', {}, this.fxG), n = Math.min(String(word).length, 14), s = Math.min(1, 7.5 / n);
    let d = ''; for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, r = i % 2 ? 1 : .8; d += (i ? 'L' : 'M') + (Math.cos(a) * 196 * r).toFixed(0) + ' ' + (Math.sin(a) * 106 * r).toFixed(0); }
    el('path', { d: d + 'Z', fill: '#ff4f6d', stroke: '#fff', 'stroke-width': 9, 'stroke-linejoin': 'round' }, g);
    const t = el('text', { 'text-anchor': 'middle', y: 22 * s + 2, 'font-size': 66 * s, fill: '#fff', 'font-family': '"Titan One","Arial Rounded MT Bold",sans-serif' }, g); t.textContent = String(word).slice(0, 14);
    this.bits.push({ kind: 'word', n: g, x, y, t: 0, life: 1.7 });
  }
  burst(n = 90) { if (this.calm) n = 12; const cols = ['#ff4f6d', '#ffd43b', '#33b8c9', '#8245e6', '#25ad55', '#fff']; for (let i = 0; i < n; i++) { const e = el(i % 3 ? 'rect' : 'circle', i % 3 ? { x: -8, y: -5, width: 16, height: 10, rx: 2, fill: cols[i % 6] } : { r: 7, fill: cols[i % 6] }, this.fxG); this.bits.push({ kind: 'bit', n: e, x: (Math.random() - .5) * this.W, y: this.top - Math.random() * 500, vx: (Math.random() - .5) * 60, vy: 170 + Math.random() * 190, r: Math.random() * 360, vr: (Math.random() - .5) * 500, t: 0, life: 6 }); } }
  startRide(kind, hanging) {
    this.letGo(); for (const p of this.cast.values()) p.drop = 0;
    const r = RIDES[kind] || RIDES.rocket; this.ride = { kind, t: 0, stars: [] }; const g = this.rideG; g.textContent = ''; g.innerHTML = R(-1600, 600, 3200, 1500, r.sky[1]) + sky(r.sky[0], r.sky[1], 'ride');
    this.ride.fl = Array.from({ length: 34 }, () => { const o = { n: el('rect', { height: 3 + Math.random() * 6, width: 20 + Math.random() * 90, rx: 4, fill: r.fleck, opacity: .25 + Math.random() * .5 }, g), x: (Math.random() - .5) * this.W * 1.3, y: this.top + Math.random() * this.H, v: 500 + Math.random() * 900 }; return o; });
    const ship = this.ride.ship = el('g', {}, g);
    const guest = hanging && this.cast.get('guest'), tow = guest && el('g', {}, ship);
    if (r.flame) this.ride.flame = el('path', { fill: '#ffb21a' }, ship);
    el('g', {}, ship).innerHTML = r.back; const seat = el('g', {}, ship); el('g', {}, ship).innerHTML = r.front;
    ['nova', 'bolt', 'pip'].forEach((id, i) => { const p = this.cast.get(id); if (!p) return; seat.appendChild(p.g); p.noLegs = true; const bal = kind === 'balloon'; p.x = p.tx = (i - 1) * (bal ? 122 : 135) - (bal ? 0 : 34); p.y = p.ty = bal ? 66 : 74; p.size = p.tsize = bal ? .66 : .56; p.look = [.7, 0]; p.lookLock = true; });
    if (guest) {
      const [x, y, back, long] = HANG[kind] || HANG.rocket, size = Math.min(.6, 172 / guest.spec.h, 170 / guest.spec.w), tall = guest.spec.h * size, end = long + tall * .5, w = 21;
      let d = `M${-w} 0V${end}M${w} 0V${end}`; for (let i = 22; i < end; i += 32) d += `M${-w} ${i}H${w}`;
      for (const [c, sw] of [['#7a4a22', 11], ['#e9b872', 6]]) el('path', { d, fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round' }, tow);
      tow.appendChild(guest.g); Object.assign(guest, { x: 0, tx: 0, y: long + tall, ty: long + tall, size, tsize: size, dangle: true, action: null, mood: 'surprised', look: [.6, -.9], lookLock: true }); this.ride.tow = { g: tow, x, y, back };
    }
    this.world.style.display = 'none';
    for (const b of this.bits.splice(0)) b.n.remove();
  }
  endRide() { const g = this.cast.get('guest'); if (g && g.dangle) { g.dangle = false; this.castG.appendChild(g.g); } for (const id of ['nova', 'bolt', 'pip']) { const p = this.cast.get(id); if (p) { p.noLegs = false; this.castG.appendChild(p.g); } } this.rideG.textContent = ''; this.ride = null; this.world.style.display = ''; this.layout(true); }
  update(dt) {
    const t = this.t += dt;
    const k = 1 - Math.exp(-2.6 * dt); for (const q of ['x', 'y', 'z']) this.cam[q] = lerp(this.cam[q], this.camTo[q], k);
    this.lift = lerp(this.lift, this.liftTo, 1 - Math.exp(-5 * dt)); this.shakeT = Math.max(0, this.shakeT - dt); const sh = this.calm ? 0 : this.shakeT * 16;
    this.svg.setAttribute('viewBox', `${-this.W / 2} ${this.top} ${this.W} ${this.H}`);
    const cx = this.cam.x, cy = this.top + this.H * .6 + this.cam.y; this.world.setAttribute('transform', `translate(${(Math.sin(t * 71) * sh).toFixed(1)} ${(Math.cos(t * 63) * sh - this.lift).toFixed(1)}) translate(${cx} ${cy}) scale(${this.cam.z}) translate(${-cx * 1.9} ${-cy})`);
    if (this.card) { const c = this.card; c.t += dt; c.rays.setAttribute('transform', `translate(0 430) rotate(${(c.t * 14).toFixed(2)})`);
      if (c.letters) c.letters.forEach((l, i) => { if (c.t > l.at) { l.v += ((1 - l.k) * 210 - l.v * 13) * dt; l.k += l.v * dt; } l.g.setAttribute('transform', `translate(${l.x.toFixed(1)} ${(c.y + Math.sin(c.t * 5 + i * .6) * 7 + (1 - l.k) * 60).toFixed(1)}) rotate(${(Math.sin(c.t * 3.1 + i) * 4).toFixed(1)}) scale(${Math.max(.001, l.k).toFixed(3)})`); }); }
    for (const p of this.cast.values()) p.update(dt, t);
    for (const p of this.pics) p.update(dt);
    if (this.real) { const r = this.real; r.t += dt; const z = this.calm ? 1 : 1 + .07 * Math.min(1, r.t / 9); r.move.setAttribute('transform', `translate(0 ${r.y}) scale(${z.toFixed(4)}) translate(0 ${-r.y})`); }
    if (this.hands) this.hands.update(dt);
    for (const b of [this.board, this.leaving]) if (b) { b.v += ((b.to - b.k) * 90 - b.v * 12) * dt; b.k += b.v * dt; b.g.setAttribute('transform', `translate(0 ${((b.k - 1) * (this.H * .5 + 420)).toFixed(1)}) rotate(${(b.v * 1.1).toFixed(2)})`); if (b === this.leaving && b.k < .02) { b.g.remove(); this.leaving = null; if (!this.board) this.pics = this.pics.filter(p => p.kind !== 'board'); } }
    for (const o of this.amb) {
      if (o.kind === 'bubbles') { o.y -= dt * (26 + o.r * 6); if (o.y < this.top - 20) o.y = FLOOR; o.n.setAttribute('transform', `translate(${(o.x + Math.sin(t + o.p) * 18).toFixed(1)} ${o.y.toFixed(1)})`); }
      else if (o.kind === 'snow') { o.y += dt * (40 + o.r * 9); if (o.y > 800) o.y = this.top - 10; o.n.setAttribute('transform', `translate(${(o.x + Math.sin(t * .8 + o.p) * 34).toFixed(1)} ${o.y.toFixed(1)})`); }
      else if (o.kind === 'stars') { o.n.setAttribute('transform', `translate(${o.x} ${o.y})`); o.n.setAttribute('opacity', (.35 + .6 * Math.abs(Math.sin(t * 1.3 + o.p))).toFixed(2)); }
      else if (o.kind === 'clouds') { o.x += dt * (7 + o.r); if (o.x > 1000) o.x = -1000; o.n.setAttribute('transform', `translate(${o.x.toFixed(1)} ${o.y})`); }
      else o.n.setAttribute('transform', `translate(${(o.x + Math.sin(t * .5 + o.p) * 40).toFixed(1)} ${(o.y * .8 + Math.cos(t * .4 + o.p) * 30).toFixed(1)})`);
    }
    if (this.ride) { const r = this.ride; r.t += dt; const e = 1 - Math.pow(1 - clamp(r.t / 1.1, 0, 1), 3), sc = (this.wide ? 1.12 : .92), tow = r.tow, up = r.kind === 'balloon' ? (tow && this.wide ? 118 : 170) : 0; if (tow) { const pull = (1 - e) * 30 + (r.off ? Math.min(34, (r.t - r.off) * 110) : 0); tow.g.setAttribute('transform', `translate(${tow.x} ${tow.y}) rotate(${(tow.back + pull + Math.sin(t * 2.3) * (this.calm ? 3 : 11) + Math.sin(t * 5.7) * 2).toFixed(1)})`); } r.ship.setAttribute('transform', `translate(${(-this.W * (1 - e) + (r.off ? 1500 * (r.t - r.off) ** 2 * 2.4 : 0) + Math.sin(t * 1.3) * 16 + (tow ? 64 : 0)).toFixed(1)} ${(this.top + this.H * (tow ? .37 : .44) + up + Math.sin(t * 2.2) * 15).toFixed(1)}) rotate(${(Math.sin(t * 1.7) * 3.4).toFixed(2)}) scale(${sc})`); if (r.flame) { const f = 130 + Math.sin(t * 37) * 34; r.flame.setAttribute('d', `M-336 -62Q${-336 - f * 1.3} -26 ${-336 - f * 1.7} 0Q${-336 - f * 1.3} 26 -336 62Z`); } for (const f of r.fl) { f.x -= f.v * dt; if (f.x < -this.W / 2 - 120) { f.x = this.W / 2 + 60; f.y = this.top + Math.random() * this.H; } f.n.setAttribute('transform', r.kind === 'balloon' ? `translate(${f.x} ${f.y}) scale(.5 1.6)` : `translate(${f.x} ${f.y})`); } }
    this.bits = this.bits.filter(b => { b.t += dt; if (b.t > b.life) { b.n.remove(); return false; } if (b.kind === 'fx') { const u = b.t / b.life; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.n.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) scale(${lerp(b.s0, b.s1, u).toFixed(2)})`); b.n.setAttribute('opacity', ((b.o || 1) * Math.min(1, (1 - u) * 2.5)).toFixed(2)); return true; } if (b.kind === 'word') { const a = Math.min(1, b.t / .3), s = (1 + 2.4 * Math.pow(a - 1, 3) + 1.4 * Math.pow(a - 1, 2)) * (b.t > b.life - .22 ? (b.life - b.t) / .22 : 1); b.n.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${-7 + Math.sin(t * 9) * 2}) scale(${Math.max(.001, s).toFixed(3)})`); } else { b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.n.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.r.toFixed(0)})`); } return true; });
    this.irisR += clamp(this.irisTo - this.irisR, -dt * 2.1, dt * 2.1); const big = Math.hypot(this.W, this.H) * .6, r = Math.max(0, this.irisR * big), my = this.top + this.H * .55;
    this.iris.style.display = this.irisR > .99 ? 'none' : ''; this.iris.setAttribute('d', `M-2600 -2600H2600V2600H-2600Z` + (r > 1 ? `M${-r} ${my}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z` : ''));
  }
}
