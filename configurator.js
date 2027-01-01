import * as T from './vendor/three/three.module.min.js';

// Where quote requests go.
const WHATSAPP = '447935967032'; // international format, digits only: 447700900000
const EMAIL = 'karo.jalal@hotmail.com';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- choices ---------- */
const STYLES = [['Five spoke', 'Five pairs of spokes'], ['Multi spoke', 'Lots of slim spokes'], ['Mesh', 'Criss-cross spokes']];
const DAMAGE = [['Kerb damage', 'Scuffs and scrapes round the edge'], ['Corrosion', 'White or bubbling patches'], ['Faded or dull', 'Lacquer peeling or gone flat'], ['Bent or buckled', 'A wobble or vibration'], ['Cracked', 'A visible crack, or losing air']];
// name, body colour, face colour, metalness, roughness, background tone
const FINISHES = [
  ['Bright silver', '#c3c7cc', '#c3c7cc', .9, .3, '#d81f28'],
  ['Anthracite', '#3c4047', '#3c4047', .85, .36, '#d2222a'],
  ['Gloss black', '#08080a', '#08080a', .2, .16, '#d81f28'],
  ['Black, diamond cut', '#08080a', '#e4e6ea', .2, .16, '#d81f28'],
  ['White', '#eceae4', '#eceae4', 0, .3, '#c0141d'],
  ['Bronze', '#80542c', '#80542c', .88, .32, '#b81018'],
];
const S = { step: 0, style: 0, damage: new Set([0]), finish: 0 };

/* ---------- wheel geometry: axis is z, rim radius is about 1 ---------- */
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
const dish = r => .22 - .15 * (1 - Math.min(1, r) ** 2); // spokes sit back towards the hub

function strip(rows) { // rows of [x,y,z] across, smooth along, crisp at its edges
  const pos = [], idx = [], n = rows[0].length;
  rows.forEach(r => r.forEach(p => pos.push(...p)));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function spoke(group, mats, a0, a1, w0, w1) {
  const N = 28, cols = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = mix(.16, .965, t), a = mix(a0, a1, t);
    const w = mix(w0, w1, t) + .07 * t ** 9 + .03 * (1 - t) ** 5, z = dish(r);
    const at = (s, dz) => { const c = Math.cos(a), n = Math.sin(a); return [c * r - n * s, n * r + c * s, z + dz]; };
    cols.push({ L: [at(-w - .012, -.17), at(-w - .008, -.02)], l: [at(-w - .008, -.02), at(-w + .006, 0)], f: [at(-w + .006, 0), at(0, .003), at(w - .006, 0)], r: [at(w - .006, 0), at(w + .008, -.02)], R: [at(w + .008, -.02), at(w + .012, -.17)] });
  }
  for (const k of ['L', 'l', 'f', 'r', 'R']) group.add(new T.Mesh(strip(cols.map(c => c[k])), k === 'f' ? mats.face : mats.body));
}
const lathe = (pts, mat) => { const m = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 160), mat); m.rotation.x = Math.PI / 2; return m; };
function spokes(style, mats) {
  const g = new T.Group();
  if (style === 0) for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + Math.PI / 2; spoke(g, mats, a - .2, a - .17, .045, .043); spoke(g, mats, a + .2, a + .17, .045, .043); }
  if (style === 1) for (let i = 0; i < 14; i++) { const a = i * TAU / 14; spoke(g, mats, a, a, .03, .03); }
  if (style === 2) for (let i = 0; i < 10; i++) { const a = i * TAU / 10; spoke(g, mats, a, a + .42, .03, .026); spoke(g, mats, a, a - .42, .03, .026); }
  return g;
}

/* ---------- paint: one shader patch handles the colour sweep and the damage ---------- */
const shared = { uSweep: { value: 9 }, uFixed: { value: 0 }, uWear: { value: new T.Vector3() }, uMap: { value: null } };
function paint() {
  const f = FINISHES[0], u = { uC0: { value: new T.Color(f[1]) }, uC1: { value: new T.Color(f[1]) }, uP0: { value: new T.Vector2(f[3], f[4]) }, uP1: { value: new T.Vector2(f[3], f[4]) } };
  const m = new T.MeshPhysicalMaterial({ clearcoat: .8, clearcoatRoughness: .12, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uSweep,uFixed; uniform vec3 uWear,uC0,uC1; uniform vec2 uP0,uP1; uniform sampler2D uMap; float gW; vec2 gP;')
      .replace('#include <color_fragment>', `
        vec2 q = ${m.userData.lathe ? 'vec2(vP.x, -vP.z)' : 'vP.xy'}; float d = length(q);
        float sw = 1. - smoothstep(uSweep - .05, uSweep, d);
        vec3 col = mix(uC0, uC1, sw); gP = mix(uP0, uP1, sw);
        vec3 dm = texture2D(uMap, q / 2.2 + .5).rgb * uWear * smoothstep(uFixed - .05, uFixed + .01, d) ${m.userData.lathe ? '* step(.93, d)' : ''};
        col = mix(col, col * .62 + vec3(.05,.045,.035), dm.b);
        col = mix(col, mix(vec3(.16,.13,.1), vec3(.6,.55,.45), smoothstep(.35,.7,dm.g)), smoothstep(.12,.3,dm.g));
        col = mix(col, mix(vec3(.1), vec3(.62), dm.r), smoothstep(.1,.3,dm.r));
        gW = clamp(smoothstep(.1,.3,dm.r) + smoothstep(.12,.3,dm.g) + dm.b * .7, 0., 1.);
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gP.y, .85, gW);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(gP.x, .25, gW);')
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * (1. - gW);');
  };
  m.userData.u = u;
  return m;
}
const mats = { body: paint(), face: paint(), lip: paint(), barrel: paint() };
mats.lip.userData.lathe = mats.barrel.userData.lathe = true;
for (const k in mats) mats[k].customProgramCacheKey = () => (mats[k].userData.lathe ? 'lathe' : 'flat');

function damageMap() { // red: kerbing, green: corrosion, blue: dull lacquer
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), k = n / 2.2;
  let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.translate(n / 2, n / 2); x.scale(1, -1); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,255,${.04 + R() * .12})`; x.beginPath(); x.ellipse((R() - .5) * n, (R() - .5) * n, 10 + R() * 70, 6 + R() * 40, R() * 3, 0, TAU); x.fill(); }
  for (const [from, to, count] of [[2.5, 3.9, 620], [.7, 1.25, 190], [4.9, 5.35, 130]])
    for (let i = 0; i < count; i++) {
      const a = mix(from, to, (R() + R()) / 2), r = (.985 + R() * .085) * k;
      x.strokeStyle = `rgba(255,0,0,${.2 + R() * .6})`; x.lineWidth = .6 + R() * 2.4;
      x.beginPath(); x.arc(0, 0, r, a, a + .01 + R() * .09); x.stroke();
    }
  for (let b = 0; b < 26; b++) {
    const a = R() * TAU, r = (.25 + R() * .78) * k, X = Math.cos(a) * r, Y = Math.sin(a) * r, size = 8 + R() * 20;
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,255,0,${.1 + R() * .3})`; x.beginPath(); x.arc(X + (R() - .5) * size * 2, Y + (R() - .5) * size * 2, 2 + R() * size * .42, 0, TAU); x.fill(); }
  }
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}

/* ---------- scene ---------- */
const view = $('view');
let gl, scene, cam, wheel, spin, web, dirty = true;
function build() {
  gl = new T.WebGLRenderer({ canvas: view, antialias: true, alpha: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(28, 1, .1, 50);

  // Studio lights, seen only as reflections
  const room = new T.Scene();
  const lamp = (x, y, z, w, h, power) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(power, power, power), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new T.Color(.045, .043, .045);
  lamp(0, 7, 2, 9, 4, 7); lamp(-7, 1, 3, 1.6, 8, 11); lamp(7, 2, 1, 1.2, 7, 8); lamp(2, 1, 9, 5, 2.5, 1.6); lamp(0, -6, 4, 8, 2, .7);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .02).texture;
  const key = new T.DirectionalLight('#fff', 1.6); key.position.set(-3, 4, 5); scene.add(key);

  shared.uMap.value = damageMap();
  wheel = new T.Group(); spin = new T.Group(); web = new T.Group(); wheel.add(spin); spin.add(web); scene.add(wheel);

  const rubber = new T.MeshStandardMaterial({ color: '#101011', roughness: .62, side: T.DoubleSide });
  const side = [[1.05, .2], [1.075, .27], [1.1, .315], [1.14, .345], [1.155, .35], [1.16, .342], [1.165, .352], [1.22, .36], [1.27, .35], [1.275, .34], [1.28, .347], [1.32, .325], [1.35, .29], [1.37, .24]];
  const tread = [.24, .16, .155, .13, .125, .03, .025, -.01, -.015, -.11, -.115, -.14, -.145, -.24].map((z, i) => [[1.372, 1.38, 1.35, 1.35, 1.383, 1.383, 1.35, 1.35, 1.383, 1.383, 1.35, 1.35, 1.38, 1.372][i], z]);
  spin.add(lathe([...side, ...tread, ...side.map(([r, z]) => [r, -z]).reverse()], rubber));
  spin.add(lathe([[.945, .215], [.958, .255], [.985, .285], [1.01, .296], [1.045, .298], [1.066, .288], [1.072, .262], [1.07, .2]], mats.lip));
  spin.add(lathe([[.962, .262], [.945, .215], [.935, .1], [.905, 0], [.89, -.2], [.9, -.45]], mats.barrel));

  // Hub, bolts and plain centre cap
  const hub = lathe([[0, .1], [.2, .1], [.255, .088], [.275, .06], [.28, -.1]], mats.barrel); spin.add(hub);
  const dark = new T.MeshStandardMaterial({ color: '#0b0b0c', roughness: .5, metalness: .6 }), steel = new T.MeshStandardMaterial({ color: '#8d9095', roughness: .3, metalness: 1 });
  const disc = (r, h, mat, x, y, z, sides = 32) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, sides), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; };
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + Math.PI / 2, x = Math.cos(a) * .18, y = Math.sin(a) * .18; spin.add(disc(.034, .012, dark, x, y, .101), disc(.021, .02, steel, x, y, .102, 6)); }
  spin.add(disc(.088, .022, dark, 0, 0, .108, 48), disc(.074, .03, steel, 0, 0, .108, 48), disc(.068, .032, dark, 0, 0, .108, 48));

  // Brake, which stays still while the wheel turns
  const rotor = new T.MeshStandardMaterial({ color: '#4b4d51', roughness: .62, metalness: .8 });
  wheel.add(disc(.76, .05, rotor, 0, 0, -.2, 96), disc(.34, .09, dark, 0, 0, -.18, 48));
  for (let i = 0; i < 48; i++) { const a = i * TAU / 48, r = [.48, .57, .66][i % 3]; wheel.add(disc(.013, .004, dark, Math.cos(a) * r, Math.sin(a) * r, -.174, 10)); }
  const sh = new T.Shape(); sh.absarc(0, 0, .83, 2.55, 3.6, false); sh.absarc(0, 0, .5, 3.52, 2.63, true); sh.closePath();
  const cal = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .1, bevelSize: .015, bevelThickness: .02, bevelSegments: 4, curveSegments: 40 }), new T.MeshPhysicalMaterial({ color: '#ffc400', roughness: .35, clearcoat: 1 }));
  cal.position.z = -.2; wheel.add(cal);

  setStyle();
}
function setStyle() {
  if (!gl) return;
  web.traverse(o => o.geometry?.dispose()); web.clear(); web.add(spokes(S.style, mats)); dirty = true;
}

/* ---------- movement: everything eases towards a target, and drawing stops when it arrives ---------- */
const cur = { ry: -1.1, rx: .05, dist: 9, x: 0, y: 0, k: 0, c: 0, d: 0 }, goal = { ...cur };
let velocity = still ? 0 : 5, angle = 0, drag = null, dragY = 0;
const run = { sweep: null, fix: null };
function pose() {
  const wide = innerWidth > 860, s = S.step;
  // x and y move the wheel across the screen, as a share of its size
  Object.assign(goal, wide
    ? [{ ry: -.62, dist: 7.6, x: -.12, y: .02 }, { ry: -.3, dist: 6.3, x: -.13, y: .03 }, { ry: -.5, dist: 9, x: 0, y: -.085 }, { ry: .5, dist: 7.6, x: -.25, y: .04 }][s]
    : [{ ry: -.5, dist: 0, x: 0, y: -.07 }, { ry: -.25, dist: 0, x: 0, y: -.16 }, { ry: -.5, dist: 0, x: 0, y: -.03 }, { ry: .45, dist: 0, x: 0, y: -.235 }][s]);
  if (!wide) { // fit by width on a phone, or by the space above the form on the last step
    const px = s === 3 ? innerHeight * .25 : s === 1 ? Math.min(innerWidth * .8, innerHeight * .31) : Math.min(innerWidth * .86, innerHeight * .42);
    goal.dist = 2.8 * innerHeight / px / (2 * Math.tan(14 * Math.PI / 180));
  }
  const on = i => +(s < 2 && S.damage.has(i) && s > 0 || s >= 2 && S.damage.has(i));
  Object.assign(goal, { k: on(0), c: on(1), d: on(2) });
  dirty = true;
}
function setFinish(first) {
  const f = FINISHES[S.finish];
  document.documentElement.style.setProperty('--tone', f[5]);
  const cut = f[1] !== f[2];
  for (const [k, c, p] of [['body', f[1]], ['barrel', f[1]], ['face', f[2], cut], ['lip', f[2], cut]]) {
    const u = mats[k].userData.u;
    u.uC0.value.copy(u.uC1.value); u.uP0.value.copy(u.uP1.value);
    u.uC1.value.set(c); u.uP1.value.set(p ? 1 : f[3], p ? .24 : f[4]);
  }
  run.sweep = 0; shared.uSweep.value = 0;
  if (first) run.fix = 0;
  if (!still) velocity = 4;
  dirty = true;
}
function resize() {
  if (!gl) return;
  gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; pose();
}
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (!dirty || document.hidden) return;
  let moving = false;
  const e = still ? 1 : 1 - Math.exp(-dt * 4.5);
  for (const k in cur) { const g = goal[k] + (k === 'ry' ? dragY : 0), d = g - cur[k]; if (Math.abs(d) > .0005) { cur[k] += d * e; moving = true; } else cur[k] = g; }
  for (const [k, u] of [['sweep', 'uSweep'], ['fix', 'uFixed']]) if (run[k] !== null) {
    run[k] = still ? 1 : Math.min(1, run[k] + dt / 1.15); const p = run[k];
    shared[u].value = (p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2) * 1.2; if (p === 1) run[k] = null; moving = true;
  }
  if (Math.abs(velocity) > .01) { angle -= velocity * dt; velocity *= Math.exp(-dt * 1.6); moving = true; }
  spin.rotation.z = angle; wheel.rotation.set(cur.rx, cur.ry, 0);
  shared.uWear.value.set(cur.k, cur.c, cur.d);
  cam.position.z = cur.dist;
  cam.setViewOffset(innerWidth, innerHeight, -cur.x * innerWidth, -cur.y * innerHeight, innerWidth, innerHeight);
  gl.render(scene, cam);
  dirty = moving || !!drag;
}
view.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: dragY }; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => { if (drag) { dragY = Math.max(-1, Math.min(1.2, drag.y + (e.clientX - drag.x) / 260)); dirty = true; } });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { drag = null; });

/* ---------- controls ---------- */
const icon = s => { // small drawing for each style card
  const line = (a, b, r0 = 7, r1 = 25) => `M${30 + Math.cos(a) * r0} ${30 + Math.sin(a) * r0}L${30 + Math.cos(b) * r1} ${30 + Math.sin(b) * r1}`;
  const n = [5, 14, 10][s]; let d = '';
  for (let i = 0; i < n; i++) { const a = i * TAU / n - Math.PI / 2; d += s === 1 ? line(a, a) : s ? line(a, a + .42) + line(a, a - .42) : line(a - .2, a - .17) + line(a + .2, a + .17); }
  return `<svg viewBox="0 0 60 60" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="30" cy="30" r="26.500" stroke-width="3"/><circle cx="30" cy="30" r="6" stroke-width="2"/><path d="${d}" stroke-width="${s ? 1.6 : 3}"/></svg>`;
};
const card = ([a, b], extra = '') => `<button type="button" aria-pressed="false"><span><b>${a}</b><small>${b}</small></span>${extra}</button>`;
$('styles').innerHTML = STYLES.map((s, i) => card(s, icon(i))).join('');
$('damage').innerHTML = DAMAGE.map(d => card(d)).join('');
$('track').innerHTML = FINISHES.map(f => `<button type="button" aria-pressed="false"><i style="--a:${f[1]};--b:${f[2]}"></i>${f[0]}</button>`).join('');
const tabs = [...$('tabs').querySelectorAll('button')];
const press = (id, on) => [...$(id).children].forEach((b, i) => b.setAttribute('aria-pressed', on(i)));
const damageText = () => [...S.damage].sort().map(i => DAMAGE[i][0]).join(', ') || 'None chosen';
function draw() {
  press('styles', i => i === S.style); press('damage', i => S.damage.has(i)); press('track', i => i === S.finish);
  $('track').style.setProperty('--i', S.finish);
  $('warn').hidden = !(S.damage.has(3) || S.damage.has(4));
  tabs.forEach((b, i) => i === S.step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  $('pill').style.translate = S.step * 100 + '% 0';
  document.body.dataset.step = S.step;
  $('spec').innerHTML = [['Style', STYLES[S.style][0]], ['Damage', damageText()], ['New finish', FINISHES[S.finish][0]]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  pose();
}
function go(n) {
  const was = S.step; if (n === was) return;
  S.step = n; dragY = 0;
  if (n >= 2 && was < 2) setFinish(true);           // repaired from the hub outwards
  if (n < 2 && was >= 2) { // back to the tired silver wheel
    const keep = S.finish; S.finish = 0; setFinish(); S.finish = keep; run.fix = null; shared.uFixed.value = 0;
  }
  if (!still && n !== 2) velocity = 3;
  draw(); $('h' + n).focus({ preventScroll: true });
}
const pick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fn([...$(id).children].indexOf(b)); $('result').hidden = true; draw(); } });
pick('styles', i => { if (i !== S.style) { S.style = i; setStyle(); if (!still) velocity = 6; } });
pick('damage', i => { S.damage.has(i) ? S.damage.delete(i) : S.damage.add(i); });
pick('track', i => { if (i !== S.finish) { S.finish = i; setFinish(); } });
$('track').addEventListener('focusin', e => $('track').style.setProperty('--i', [...$('track').children].indexOf(e.target))); // keep the focused finish in view
tabs.forEach((b, i) => b.addEventListener('click', () => go(i)));
$('next').addEventListener('click', () => go(S.step + 1));

/* ---------- quote message: nothing is stored or sent by the site ---------- */
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  const text = [`Hi, I'd like a quote please.`, `Name: ${d.name}`, d.postcode && `Postcode: ${d.postcode}`, `Wheels: ${d.count}, size: ${d.size.toLowerCase()}`, `Style: ${STYLES[S.style][0]}`, `Damage: ${damageText()}`, `New finish: ${FINISHES[S.finish][0]}`, `I'll send photos of each wheel.`].filter(Boolean).join('\n');
  $('message').textContent = text;
  if (WHATSAPP) { $('send-wa').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`; $('send-wa').hidden = false; }
  if (EMAIL) { $('send-mail').href = `mailto:${EMAIL}?subject=${encodeURIComponent('Wheel quote request')}&body=${encodeURIComponent(text)}`; $('send-mail').hidden = false; }
  $('copy').textContent = 'Copy message';
  $('result').hidden = false; $('result').focus();
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('message').textContent); $('copy').textContent = 'Copied'; }
  catch { $('copy').textContent = 'Select the text above to copy'; }
});

draw();
try { build(); addEventListener('resize', resize); resize(); requestAnimationFrame(frame); view.classList.add('on'); }
catch (err) { console.warn('3D view unavailable, the steps still work', err); gl = null; $('hint').hidden = true; }
