'use strict';
{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs, to) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); to.append(e); return e; };
document.documentElement.classList.add('js');
$('#year').textContent = new Date().getFullYear();

/* ---------- Twin screw rotors ----------
   Four lobes mesh with six flutes. The lobes are arcs centred on the pitch circle; the flutes are
   not drawn by hand but cut by rolling the lobed rotor against a blank, the way a hob would. */
const GAP = 200, PITCH = 80, LOBE = 44, ROOT = 76, TIP = PITCH + LOBE, BLANK = GAP - ROOT - 1.5, TAU = Math.PI * 2;
const lobed = (a) => {
  const q = ((a % (TAU / 4)) + TAU / 4 + TAU / 8) % (TAU / 4) - TAU / 8, s = PITCH * Math.sin(q);
  return Math.abs(s) < LOBE ? Math.max(ROOT, PITCH * Math.cos(q) + Math.sqrt(LOBE * LOBE - s * s)) : ROOT;
};
const outline = (r, n) => 'M' + Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return `${(Math.cos(a) * r(a)).toFixed(2)} ${(Math.sin(a) * r(a)).toFixed(2)}`; }).join('L') + 'Z';
const bins = 90, flute = new Float32Array(bins).fill(BLANK);
for (let t = 0; t < TAU / 4; t += 0.006) for (let a = -1.1; a < 1.1; a += 0.006) {
  const r = lobed(a - t) + 1.2, x = Math.cos(a) * r - GAP, y = Math.sin(a) * r, d = Math.hypot(x, y);
  if (d >= BLANK) continue;
  let g = (Math.atan2(y, x) + t * (4 / 6)) % (TAU / 6); if (g < 0) g += TAU / 6;
  const k = Math.min(bins - 1, Math.floor((g / (TAU / 6)) * bins)); if (d < flute[k]) flute[k] = d;
}
const fluted = (a) => { const g = (((a % (TAU / 6)) + TAU / 6) % (TAU / 6)) / (TAU / 6) * bins - 0.5, i = Math.floor(g), f = g - i; return flute[(i + bins) % bins] * (1 - f) + flute[(i + 1) % bins] * f; };
$('#malePath').setAttribute('d', outline(lobed, 480));
$('#femalePath').setAttribute('d', outline(fluted, 540));
const wall = TIP + 4, half = Math.sqrt(wall * wall - (GAP / 2) ** 2);
$('#casing').setAttribute('d', `M${GAP / 2} ${-half}A${wall} ${wall} 0 1 1 ${GAP / 2} ${half}A${wall} ${wall} 0 1 1 ${GAP / 2} ${-half}Z`);
const male = $('#male'), female = $('#female');
const turn = (a) => { male.setAttribute('transform', `rotate(${a})`); female.setAttribute('transform', `translate(${GAP} 0) rotate(${(-a * 4) / 6})`); };
turn(0);

/* ---------- Gauges ---------- */
const polar = (deg, r) => { const a = (deg * Math.PI) / 180; return [100 - Math.cos(a) * r, 108 - Math.sin(a) * r]; };
const sweep = (to, r) => { const [x0, y0] = polar(0, r), [x1, y1] = polar(to, r); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
$$('.gauge').forEach((g) => {
  const svg = $('svg', g), deg = (g.dataset.to / g.dataset.max) * 180;
  make('path', { class: 'arc', d: sweep(180, 84) }, svg); make('path', { class: 'arc on', d: sweep(deg, 84) }, svg);
  for (let i = 0; i <= 10; i++) { const [a, b] = polar(i * 18, 72), [c, d] = polar(i * 18, i % 5 ? 65 : 58); make('path', { class: 'tick', d: `M${a} ${b}L${c} ${d}` }, svg); }
  g.needle = make('path', { class: 'needle', d: 'M34 108l66-5v10z' }, svg); make('circle', { class: 'hub', cx: 100, cy: 108, r: 9 }, svg);
  g.show = () => { g.needle.style.transform = `rotate(${deg}deg)`; };
  if (still) g.show();
});

/* ---------- Welding robot: two arms that reach for each weld in turn ---------- */
const SPOTS = [[300, 252], [352, 240], [398, 200], [458, 181], [520, 182], [572, 214]];
const BASE = [100, 312], L1 = 236, L2 = 262, HEAD = 30;
const dots = SPOTS.map(([cx, cy]) => make('circle', { class: 'weld', cx, cy, r: 6 }, $('#welds')));
const pose = (x, y) => {
  const wx = x - BASE[0], wy = y - HEAD - BASE[1], d = Math.min(L1 + L2 - 1, Math.hypot(wx, wy));
  const a = Math.atan2(wy, wx) - Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), ex = BASE[0] + Math.cos(a) * L1, ey = BASE[1] + Math.sin(a) * L1;
  $('#arm1').setAttribute('d', `M${BASE[0]} ${BASE[1]}L${ex} ${ey}`); $('#arm2').setAttribute('d', `M${ex} ${ey}L${x} ${y - HEAD}`);
  $('#elbow').setAttribute('cx', ex); $('#elbow').setAttribute('cy', ey); $('#gun').setAttribute('transform', `translate(${x} ${y})`);
};
const sparks = Array.from({ length: 12 }, () => make('line', { class: 'spark', opacity: 0 }, $('#sparks')));
const STEP = 1.15, ease = (t) => t * t * (3 - 2 * t);
const weld = (time) => {
  const n = SPOTS.length, at = (time / STEP) % (n + 1), i = Math.floor(at), f = at - i;
  const from = SPOTS[(i + n - 1) % n], to = SPOTS[i % n], move = Math.min(1, f / 0.62), k = ease(move), hit = i < n && f > 0.62;
  pose(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * 44);
  dots.forEach((d, j) => d.classList.toggle('done', i < n && (j < i || (j === i && hit))));
  const p = hit ? (f - 0.62) / 0.38 : 1;
  sparks.forEach((s, j) => { const a = (j / 12) * TAU + i, r = 8 + p * (24 + (j % 4) * 11), x = to[0] + Math.cos(a) * r, y = to[1] + Math.sin(a) * r + p * p * 18; s.setAttribute('opacity', p < 1 ? 1 - p : 0); s.setAttribute('x1', x); s.setAttribute('y1', y); s.setAttribute('x2', x + Math.cos(a) * 9); s.setAttribute('y2', y + Math.sin(a) * 9); });
};
if (still) { pose(...SPOTS[2]); dots.forEach((d, i) => d.classList.toggle('done', i < 3)); }

/* ---------- Robotic spot welding gun: index, clamp, weld, release ---------- */
const PITCHES = 64, CYCLE = 2.6, nuggets = [0, 1, 2].map(() => make('circle', { class: 'nugget', cy: 360, r: 9 }, $('#nuggets')));
const arcs = Array.from({ length: 16 }, () => make('line', { class: 'spark', opacity: 0 }, $('#arc')));
const part = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));
const spot = (time) => {
  const t = (time % CYCLE) / CYCLE, slide = part(t, 0, 0.24), shut = part(t, 0.24, 0.38) - part(t, 0.74, 0.9), hot = t > 0.4 && t < 0.72, p = (t - 0.4) / 0.32;
  $('#ram2').setAttribute('transform', `translate(0 ${shut * 30})`);
  nuggets.forEach((n, i) => { const x = 560 - (i + slide) * PITCHES; n.setAttribute('cx', x); n.setAttribute('opacity', x < 396 ? 0 : 1); });
  if (t > 0.55) nuggets[2].setAttribute('cx', 560), nuggets[2].setAttribute('opacity', 1);
  $('#glow').style.opacity = hot ? 0.75 + Math.sin(time * 60) * 0.25 : 0;
  arcs.forEach((s, i) => { const f = (p * 3 + i * 0.37) % 1, a = (i % 2 ? 0 : Math.PI) + (((i * 7) % 16) / 16 - 0.5) * 1.5, r = 20 + f * (60 + (i % 5) * 16), x = 560 + Math.cos(a) * r, y = 360 + Math.sin(a) * r + f * f * 40; s.setAttribute('opacity', hot ? 1 - f : 0); s.setAttribute('x1', x); s.setAttribute('y1', y); s.setAttribute('x2', x + Math.cos(a) * 11); s.setAttribute('y2', y + Math.sin(a) * 11 + f * 6); });
};
spot(still ? CYCLE * 0.68 : 0);

/* ---------- Training gears: 16 teeth drive 24, same tooth size, so they really mesh ---------- */
const cog = (teeth) => {
  const r = teeth * 5, p = TAU / teeth, pts = [];
  for (let i = 0; i < teeth; i++) for (const [f, d] of [[-0.29, -10], [-0.24, -2], [-0.13, 9], [0.13, 9], [0.24, -2], [0.29, -10]]) pts.push(`${(Math.cos((i + f) * p) * (r + d)).toFixed(2)} ${(Math.sin((i + f) * p) * (r + d)).toFixed(2)}`);
  return 'M' + pts.join('L') + 'Z';
};
$('#gearA path').setAttribute('d', cog(16)); $('#gearB path').setAttribute('d', cog(24));
const mesh = (a) => { $('#gearA').setAttribute('transform', `rotate(${a})`); $('#gearB').setAttribute('transform', `translate(200 0) rotate(${7.5 - (a * 16) / 24})`); };
mesh(0);

/* ---------- Pneumatic bumper ---------- */
const gap = $('#gap'), state = $('#state');
const brake = () => {
  const v = +gap.value, out = v >= 62; $('#wall').setAttribute('transform', `translate(${500 - v * 1.16} 0)`);
  $('#ram').style.transform = out ? 'translateX(54px)' : 'none';
  const text = out ? 'Too close. The cylinder fires and the bumper is out.' : 'Clear road. Bumper stays in.';
  if (state.textContent !== text) state.textContent = text; state.classList.toggle('out', out);
};
gap.addEventListener('input', brake); brake();

/* ---------- Car on the hill road, driven by scrolling ---------- */
const road = $('#road'), climber = $('#climber'), length = road.getTotalLength();
const drive = (p) => {
  const s = 40 + p * (length - 90), a = road.getPointAtLength(s), b = road.getPointAtLength(s + 4);
  climber.setAttribute('transform', `translate(${a.x} ${a.y - 9}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
};
drive(0.55);

/* ---------- Things arrive once ---------- */
const groups = [['.job .about > *, h2, .cell, .gunbox, .spm, .pair article, .kit > *, .training > svg, .training li'], ['.gauge', 1], ['.unit', 1], ['.parts > div', 1]];
groups.forEach(([q, row]) => $$(q).forEach((el) => { el.classList.add('in-view'); if (row) el.style.setProperty('--i', [...el.parentNode.children].indexOf(el)); }));
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add('seen'); e.target.show?.(); seen.unobserve(e.target); }), { rootMargin: '0px 0px -8% 0px' });
$$('.in-view').forEach((el) => seen.observe(el));

/* ---------- One loop runs whatever is on screen ---------- */
if (!still) {
  const live = new Set(), watch = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target))));
  const rotors = $('#rotors'), robot = $('#robot'), hill = $('#hill'), spotgun = $('#spotgun'), gears = $('#gears');
  [rotors, robot, hill, spotgun, gears].forEach((el) => watch.observe(el));
  let angle = 0, speed = 14, before = scrollY, last = 0, weldTime = 0, gunTime = 0, gearAngle = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (live.has(rotors)) { const v = dt ? Math.abs(scrollY - before) / dt : 0; speed += (14 + Math.min(420, v * 0.45) - speed) * Math.min(1, dt * 5); angle = (angle + speed * dt) % 1080; turn(angle); }
    before = scrollY;
    if (live.has(robot)) weld((weldTime += dt));
    if (live.has(spotgun)) spot((gunTime += dt));
    if (live.has(gears)) mesh((gearAngle = (gearAngle + dt * 16) % 1080));
    if (live.has(hill)) { const r = hill.getBoundingClientRect(); drive(Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height)))); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
}
