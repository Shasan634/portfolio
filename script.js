/* A harbour at night. Scroll moves the camera; one set of points redraws itself as each project.
   To add a project: add a <section class="stop" data-shape="name"> and a shape called name below. */
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const N = 13000, DATA = window.DATA, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const stops = $$('.stop'), solid = $('.solid');

/* ---------- Point pictures: [x, y, z, size, r, g, b, a] inside -1..1 ---------- */
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const C = Object.fromEntries(Object.entries({ice: '#cfe8ff', red: '#ff2f62', amber: '#ffbb18', green: '#00e88c', cyan: '#19cdf0', violet: '#a566ff', blue: '#3f8dff', dim: '#28518c'}).map(([k, v]) => [k, hex(v)]));
const drawn = (paint, gap, deep = .16) => {
  const S = 400, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', {willReadFrequently: true}); g.translate(S / 2, S / 2); g.scale(S / 2, -S / 2); paint(g);
  const d = g.getImageData(0, 0, S, S).data, out = [];
  for (let y = -1 + gap / 2; y < 1; y += gap) for (let x = -1 + gap / 2; x < 1; x += gap) { const i = 4 * ((((1 - y) * S / 2) | 0) * S + (((x + 1) * S / 2) | 0)); if (d[i + 3] > 127) out.push([x, y, (rnd() - .5) * deep, gap * .62, ...[0, 1, 2].map(k => (d[i + k] / 255) ** 2.2), 1]); }
  return out;
};
const box = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const cut = (g, f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };
const shapes = {
  face() {
    const {w, h, d} = DATA.face, px = atob(d), out = [], s = 1.72 / w;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = px.charCodeAt(y * w + x) / 255; if (!v) continue; const t = clamp((v - .08) / .72), hair = t < .12;
      for (let k = 0; k < (t > .45 ? 2 : 1); k++) out.push([(x - w / 2 + (k ? .5 : 0)) * s, (h / 2 - y + (k ? .5 : 0)) * s, t * .3, s * (hair ? .34 : .3 + t * .42), ...(hair ? C.blue : mix(C.cyan, C.ice, t)), hair ? .5 : .14 + t * .62]); }
    return out;
  },
  ship() {                                         // a cargo ship over a radar screen
    const out = [], beam = x => .2 * (x > .3 ? 1 - ((x - .3) / .58) ** 2 : 1), sheer = x => -.1 + (x > .4 ? (x - .4) * .22 : 0);
    for (let i = 0; i < 4600; i++) { const x = -.85 + rnd() * 1.73, v = rnd() ** .8, s = rnd() < .5 ? -1 : 1, y = lerp(-.42, sheer(x), v), rake = x > .5 ? (v - 1) * .16 : 0; out.push([x + rake, y, s * beam(x) * (.5 + .5 * v), .0085, ...(v < .28 ? C.red : v > .95 ? C.ice : C.blue), v > .95 ? 1 : .6]); }
    const face = (x, y, z, w, h, d, c, n, a) => { for (let i = 0; i < n; i++) { const p = [rnd(), rnd(), rnd()], k = rnd(), e = k < .45 ? 2 : k < .75 ? 1 : 0; p[e] = e == 1 ? 1 : Math.round(p[e]); if (rnd() < .45) p[(e + 1) % 3] = Math.round(p[(e + 1) % 3]); out.push([x + p[0] * w, y + p[1] * h, z + (p[2] - .5) * d, .0085, ...c, a]); } };
    const paint = [C.amber, C.red, C.cyan, C.green, C.ice]; for (let b = 0; b < 7; b++) for (let t = 0; t < (b == 0 || b == 6 ? 2 : 3); t++) face(-.38 + b * .135, -.09 + t * .105, 0, .122, .095, .34, paint[(b * 3 + t * 2) % 5], 215, .75);
    face(-.74, -.1, 0, .2, .46, .34, C.ice, 1100, .8); face(-.7, .36, 0, .1, .1, .12, C.red, 200, .9); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) out.push([-.72 + i * .02, .02 + r * .09, s * .175, .014, ...C.amber, 1]);
    for (let i = 0; i < 2300; i++) { const r = Math.sqrt(rnd()) * .98, a = rnd() * 6.283; out.push([r * Math.cos(a), -.72, r * Math.sin(a), .008, ...C.green, .9]); }
    for (const r of [.33, .66, .99]) for (let i = 0; i < 330 * r + 60; i++) { const a = i / (330 * r + 60) * 6.283; out.push([r * Math.cos(a), -.719, r * Math.sin(a), .008, ...C.ice, .9]); }
    for (const [x, z, dark] of [[.62, .55, 1], [-.72, .4, 0], [.3, -.75, 0], [-.45, -.62, 1]]) for (let i = 0; i < 64; i++) { const s = (i % 16) / 16 * 2 - 1, q = i >> 4, u = .075, p = [[s, 1], [1, s], [s, -1], [-1, s]][q], w = dark ? [(p[0] - p[1]) * .7, (p[0] + p[1]) * .7] : p; out.push([x + w[0] * u, -.52 + w[1] * u, z, .012, ...(dark ? C.red : C.ice), 1]); }
    return out;
  },
  weather() {
    const out = [], n = DATA.actual.length, X = i => -1 + 2 * i / (n - 1), Y = v => v * 1.4 - .75;
    const line = (a, c, z, dots, per) => { for (let i = 0; i < n; i++) { for (let k = 0; k < dots; k++) { const r = .02 * Math.sqrt(rnd()), t = rnd() * 6.283; out.push([X(i) + r * Math.cos(t), Y(a[i]) + r * Math.sin(t), z, .012, ...c, 1]); } if (i < n - 1) for (let k = 0; k < per; k++) { const t = k / per; out.push([X(i + t), Y(lerp(a[i], a[i + 1], t)), z, .01, ...c, .9]); } } };
    line(DATA.actual, C.ice, .12, 24, 44); line(DATA.pred, C.amber, -.12, 18, 34);
    for (let i = 0; i < 4200; i++) { const x = rnd() * (n - 1), j = x | 0, top = Y(lerp(DATA.actual[j], DATA.actual[j + 1] ?? DATA.actual[j], x - j)), y = -1 + (top + 1) * rnd(); out.push([X(x), y, .12 - .24 * rnd(), .006, ...C.blue, .15 + .5 * ((y + 1) / (top + 1)) ** 3]); }
    return out;
  },
  space() {
    const out = [];
    for (let i = 0; i < 4200; i++) out.push([.4, rnd() * 6.283, Math.acos(2 * rnd() - 1), .012, ...mix(C.blue, C.cyan, rnd()), .8]);
    for (let i = 0; i < 8800; i++) { const q = rnd(), r = q < .72 ? .47 + rnd() * .2 + rnd() ** 3 * .1 : q < .9 ? .72 + rnd() * .24 : .97 + rnd() * .03, k = rnd(); out.push([r, rnd() * 6.283, q < .9 ? .3 + rnd() * 1.6 : 1.45 + rnd() * .1, .005 + rnd() ** 4 * .013, ...(k < .65 ? C.red : k < .8 ? C.amber : C.ice), 1]); }
    return out;
  },
  cart: () => drawn(g => {
    const n = '#cfe8ff'; g.lineWidth = .09; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = n; g.beginPath(); g.moveTo(-.95, .72); g.lineTo(-.68, .72); g.lineTo(-.36, -.42); g.lineTo(.66, -.42); g.stroke();
    g.fillStyle = '#5da4ee'; g.beginPath(); g.moveTo(-.6, .42); g.lineTo(.92, .42); g.lineTo(.7, -.24); g.lineTo(-.42, -.24); g.fill();
    cut(g, () => { g.lineWidth = .035; for (const x of [-.26, .02, .3, .58]) { g.beginPath(); g.moveTo(x, .46); g.lineTo(x * .82 + .02, -.28); g.stroke(); } g.beginPath(); g.moveTo(-.7, .1); g.lineTo(1, .1); g.stroke(); });
    box(g, '#ff2f62', -.42, .47, .34, .3, .03); box(g, '#ffbb18', -.04, .47, .28, .46, .03); box(g, '#00e88c', .28, .47, .42, .22, .03);
    for (const x of [-.24, .54]) { g.fillStyle = n; g.beginPath(); g.arc(x, -.7, .14, 0, 7); g.fill(); cut(g, () => { g.beginPath(); g.arc(x, -.7, .06, 0, 7); g.fill(); }); }
  }, .0142, .42),
  spike() {
    const out = [], p = DATA.spike, n = p.length / 2, avg = .637, k = .9;
    for (let i = 0; i < 12400; i++) { const j = (rnd() * n) | 0, a = p[2 * j], b = p[2 * j + 1], up = b > .66, lo = up ? avg : Math.min(a, avg), hi = up ? b : avg, r = Math.sqrt(lo * lo + rnd() * (hi * hi - lo * lo)), t = -Math.PI / 2 + 2 * Math.PI * (j + rnd()) / n, d = Math.abs(r - avg);
      out.push([r * k * Math.cos(t), -r * k * Math.sin(t), up ? d * .9 : -d, .0085, ...(up ? mix(C.amber, C.red, clamp(d / .4)) : mix(C.green, C.blue, clamp(d / .16))), .9]); }
    for (let i = 0; i < 600; i++) { const t = i / 600 * 6.283; out.push([.93 * Math.cos(t), .93 * Math.sin(t), 0, i % 150 == 0 ? .03 : .005, ...C.ice, .8]); }
    return out;
  },
  flows() {
    const F = DATA.flows, col = [C.cyan, C.green, C.amber, C.red, C.blue, C.violet], src = [5, 4, 3, 2, 1, 0], ds = [0, 1, 2, 3, 4, 5], tot = F.flat().reduce((a, b) => a + b), H = 1.35, gap = .1, out = [], A = {}, B = {};
    let y = .95; for (const s of src) for (const d of ds) { A[s + '_' + d] = y; y -= F[s][d] / tot * H + (d == 5 ? gap : 0); }
    y = .95; for (const d of ds) for (const s of src) { B[s + '_' + d] = y; y -= F[s][d] / tot * H + (s == 0 ? gap : 0); }
    for (const s of src) for (const d of ds) { const w = F[s][d] / tot * H, n = Math.max(24, Math.round(F[s][d] / tot * 12400)); for (let i = 0; i < n; i++) { const v = rnd() * w; out.push([rnd(), A[s + '_' + d] - v, B[s + '_' + d] - v, .0095, ...col[s], .85]); } }
    return out;
  },
  waffle() {
    const out = [], g = .0175;
    DATA.waffle.forEach(([m, w], i) => { const X = -1.03 + (i % 7) * .298, Y = i < 7 ? .08 : -.72; for (let k = 0; k < 300; k++) for (let q = 0; q < 3; q++) out.push([X + (k % 15) * g, Y + ((k / 15) | 0) * g * 1.75, q * .03 - .03, g * .52, ...(k < m * 1.5 ? C.green : k < w * 1.5 ? C.ice : C.dim), k < m * 1.5 ? .5 : .75]); });
    return out;
  },
  four: () => drawn(g => {
    const n = 9, u = 1.9 / n, at = (c, cells) => cells.forEach(([x, y]) => box(g, c, -.95 + x * u + .008, -.95 + y * u + .008, u - .016, u - .016, .012));
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) at('#17345f', [[x, y]]);
    const A = '#ffbb18', W = '#cfe8ff', K = '#19cdf0', D = '#ff2f62';
    at(A, [[4, 4], [5, 4], [4, 5], [5, 5]]); at(W, [[3, 4], [3, 3], [2, 3]]); at(K, [[6, 5], [6, 6]]); at(D, [[4, 3], [5, 3]]); at(W, [[5, 6], [5, 7], [4, 7]]); at(K, [[3, 5], [2, 5], [2, 4]]); at(A, [[7, 6], [7, 7]]); at(D, [[6, 7], [6, 8], [7, 8]]); at(K, [[5, 2], [4, 2]]); at(A, [[3, 1], [3, 2], [2, 2]]); at(W, [[6, 3], [6, 2], [7, 2]]); at(D, [[1, 3]]); at(K, [[3, 8]]); at(D, [[7, 4], [8, 4], [8, 5]]);
  }, .0165, .1),
  tasks: () => drawn(g => {
    [['#00e88c', 1, 1], ['#ffbb18', .62, 1], ['#19cdf0', .86, 1], ['#ff2f62', .5, 0], ['#cfe8ff', .74, 0]].forEach(([c, w, done], i) => { const y = .62 - i * .36; box(g, c, -.92, y, .25, .25, .05);
      cut(g, () => { if (done) { g.lineWidth = .05; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-.86, y + .13); g.lineTo(-.81, y + .07); g.lineTo(-.72, y + .19); g.stroke(); } else { g.beginPath(); g.roundRect(-.87, y + .05, .15, .15, .02); g.fill(); } });
      box(g, c, -.56, y + .15, 1.4 * w, .1, .05); box(g, '#3f6fae', -.56, y + .01, w, .07, .035); });
  }, .0108, .2),
  scatter() { const out = []; for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = .6 + rnd() ** .6 * 3.4; out.push([r * Math.cos(a), -.8 + rnd() ** 2 * 3, r * Math.sin(a), .006 + rnd() ** 6 * .014, ...(rnd() < .4 ? C.amber : C.ice), .75]); } return out; },
};
const kind = {space: 1, flows: 2, ship: 3};
const fill = name => {
  let p = shapes[name](); for (let i = p.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  const n0 = p.length; if (n0 > N) p.length = N; while (p.length < N) p.push(p[p.length % n0]);
  p = p.map(q => [q[0] + rnd() * .7, q]).sort((a, b) => a[0] - b[0]); const P = new Float32Array(N * 4), K = new Float32Array(N * 4);
  p.forEach(([, q], i) => { P.set(q.slice(0, 4), i * 4); K.set(q.slice(4), i * 4); }); return {p: new THREE.BufferAttribute(P, 4), c: new THREE.BufferAttribute(K, 4)};
};

/* ---------- World ---------- */
const world = canvas => {
  const R = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'}); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .1, 400), FOG = new THREE.Color('#0d1f40'); S.fog = new THREE.FogExp2(FOG, .0125);
  const CEN = new THREE.Vector3(0, 3.75, 0), RAD = 2.35, col = h => new THREE.Color(h), time = {value: 20};
  const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.14+ns(p*8.7)*.07;}`;

  /* Sky */
  S.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {time}, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform float time;varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.026,.075,.17),vec3(.003,.009,.03),smoothstep(0.,.5,h));
      vec3 m=normalize(vec3(.17,.37,-1.));float k=max(dot(n,m),0.);c+=vec3(.2,.34,.55)*(pow(k,60.)*.45+pow(k,9.)*.12);float moon=smoothstep(.99955,.99968,k);c+=vec3(2.6,2.9,3.2)*moon*(.75+.3*fb(n.xy*70.));
      vec2 q=n.xz/(h+.18);float cl=smoothstep(.42,.85,fb(q*1.3+vec2(time*.006,0.)));c=mix(c,c*.5+vec3(.02,.035,.065)+vec3(.25,.36,.5)*pow(k,14.)*.6,cl*smoothstep(0.,.1,h));
      vec2 g=n.xy*150./(1.+abs(n.z)*.2);vec2 i=floor(g);float r=hs(i);float s=step(.985,r)*smoothstep(.32,.0,length(fract(g)-.5-.25*(vec2(hs(i+3.),hs(i+9.))-.5)));c+=vec3(.7,.85,1.)*s*(1.-cl)*smoothstep(.03,.3,h)*(.5+.5*sin(time*1.5+r*900.))*(1.-moon);gl_FragColor=vec4(c,1.);}`})));

  /* Land: two headlands meeting at the Narrows */
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j), h2(i + 1, j), a), lerp(h2(i, j + 1), h2(i + 1, j + 1), a), b); };
  const fbm = (x, y) => n2(x, y) * .5 + n2(x * 2.1, y * 2.1) * .27 + n2(x * 4.3, y * 4.3) * .15 + n2(x * 9, y * 9) * .08;
  const land = (x, z) => { const w = lerp(17, 5.5, smooth(-8, -78, z)), cx = 2.5 * smooth(-10, -80, z), d = Math.abs(x - cx) - w - (fbm(x * .11 + 5, z * .11) - .5) * 7; if (d < 0) return -1.5; const right = x > cx, fade = 1 - smooth(-95, -135, z), top = right ? 30 : lerp(17, 22, smooth(-30, -80, z));
    return -1.5 + (top * (1 - Math.exp(-d / (right ? 13 : 19))) * (.55 + .8 * fbm(x * .045, z * .045 + 9)) + Math.min(d, 3) * 1.1 * fbm(x * .5, z * .5)) * fade; };
  const tg = new THREE.PlaneGeometry(190, 150, 230, 180); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -62); const tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setY(i, land(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const tc = new Float32Array(tp.count * 3), tn = tg.attributes.normal, rock = col('#2a3444'), snow = col('#a9c3e2'), k0 = new THREE.Color();
  for (let i = 0; i < tp.count; i++) { const f = smooth(.62, .86, tn.getY(i) + (fbm(tp.getX(i) * .3, tp.getZ(i) * .3) - .5) * .35) * smooth(1, 3.5, tp.getY(i)); k0.copy(rock).lerp(snow, f).toArray(tc, i * 3); }
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); S.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .95})));

  /* Solid things share one mesh; glowing things share another */
  const parts = [], glow = [], M = new THREE.Matrix4(), E = new THREE.Euler();
  const put = (list, g, c, k = 1, m) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m); const a = new Float32Array(g.attributes.position.count * 3), q = col(c).multiplyScalar(k); for (let i = 0; i < a.length; i += 3) q.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g); };
  const B = (list, w, h, d, x, y, z, c, k, m) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); put(list, g, c, k, m); };
  const Q = .75;                                     // quay height
  B(parts, 26, Q + 2, 48, -20.2, (Q - 2) / 2, -13, '#39424f'); B(parts, .5, .22, 48, -7.35, Q + .1, -13, '#5b4a3a');
  for (let z = 10; z > -36; z -= 2.6) B(parts, .3, 2.2, .3, -7.05, -.3, z, '#2b221b');
  for (let x = -7; x < -1.6; x += .36) B(parts, .33, .12, 2, x, .62 + rnd() * .02, 0, rnd() < .5 ? '#6a5442' : '#5a4636');
  for (const x of [-5.6, -3.4]) for (const z of [-.9, .9]) B(parts, .2, 2, .2, x, -.3, z, '#2b221b');
  const deck = new THREE.CylinderGeometry(2.25, 2.35, .3, 64); deck.translate(0, .55, 0); put(parts, deck, '#4a5563');
  for (const [r, t, k] of [[2.05, .025, 1.6], [1.25, .018, 1.1]]) { const g = new THREE.TorusGeometry(r, t, 8, 96); g.rotateX(Math.PI / 2); g.translate(0, .72, 0); put(glow, g, '#bfe2ff', k); }
  const paints = ['#c4283f', '#e9b02b', '#2f7fb8', '#e9e3d5', '#2c9a72', '#d9662e', '#6d4a9c', '#d8708f', '#3aa7b5', '#b9352f', '#e4c65a', '#4767b4'];
  const rowM = new THREE.Matrix4().makeRotationY(Math.PI / 2 - .1).setPosition(-10.6, Q, 0);   // houses face the water
  let along = -7.6; paints.forEach((p, n) => {
    const w = 2.3 + (n % 3) * .22, fl = n % 4 == 1 ? 2 : 3, h = fl * 1.42 + .55, x = along + w / 2, white = '#dfe6ee', b = (...a) => B(parts, ...a, 1, rowM); along += w + .03;
    b(w, h, 4, x, h / 2, -2, p); for (let y = .35; y < h - .3; y += .17) b(w - .1, .022, .02, x, y, .008, '#' + col(p).multiplyScalar(.45).getHexString());
    for (const s of [-1, 1]) b(.1, h, .06, x + s * (w / 2 - .05), h / 2, .02, white);
    b(w + .06, .2, .34, x, h, .06, white); b(w + .04, .08, .44, x, h + .13, .08, white);
    if (n % 2) { const g = new THREE.CylinderGeometry(w * .5, w * .7, 1.15, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 1.6); g.translate(x, h + .72, -1.6); put(parts, g, '#222b3a', 1, rowM); b(.72, .8, .7, x, h + .62, -.25, p); b(.84, .1, .8, x, h + 1.05, -.25, white); B(glow, .42, .5, .03, x, h + .6, .115, '#ffc878', rnd() < .7 ? 1.3 : .06, rowM); }
    b(.34, 1, .34, x + w * .28, h + (n % 2 ? 1.5 : .5), -2.2, '#5d3a31');
    const lit = (X, Y) => { b(.62, .98, .05, X, Y, .03, white); const on = rnd() < .66; B(glow, .48, .84, .03, X, Y, .05, on ? (rnd() < .8 ? '#ffbe6b' : '#ffe2ae') : '#1b2c4a', on ? .8 + rnd() * .8 : .35, rowM); b(.5, .04, .02, X, Y, .075, white); b(.03, .84, .02, X, Y, .075, white); };
    const dx = x - w * .24, wx = x + w * .22; for (let f = 1; f < fl; f++) { lit(dx, f * 1.42 + 1); lit(wx, f * 1.42 + 1); } lit(wx, 1.12);
    b(.78, 1.5, .06, dx, .95, .03, white); b(.6, 1.3, .06, dx, .86, .06, paints[(n * 5 + 3) % 12]); B(glow, .5, .14, .03, dx, 1.62, .07, '#ffd28a', 1.2, rowM); b(.9, .18, .6, dx, .09, .3, '#7b8591');
  });
  const lampAt = []; for (let z = 7; z > -34; z -= 6) { const x = -8.2; put(parts, new THREE.CylinderGeometry(.045, .07, 3, 8).translate(x, Q + 1.5, z), '#141a24'); B(parts, .34, .06, .34, x, Q + 3.32, z, '#141a24'); put(glow, new THREE.SphereGeometry(.13, 12, 10).translate(x, Q + 3.14, z), '#ffb65c', 5); lampAt.push([x, Q + 3.1, z]); }
  // Dory
  const dory = new THREE.Group(); { const s = new THREE.Shape(); s.moveTo(-1.5, .5); s.quadraticCurveTo(0, .22, 1.6, .62); s.lineTo(1.15, 0); s.lineTo(-1.1, 0); const g = new THREE.ExtrudeGeometry(s, {depth: .8, bevelEnabled: false}); g.translate(0, 0, -.4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - Math.abs(p.getX(i) / 1.7) ** 2 * .9) * (.6 + p.getY(i) * .9)); g.computeVertexNormals(); dory.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({color: '#d59a2a', roughness: .7}))); dory.position.set(-4.6, -.08, 3.7); dory.rotation.y = .5; } S.add(dory);
  // Cabot Tower on the right headland, lighthouse on the left
  { const x = 27, z = -62, y = land(x, z) - .4; B(parts, 4.2, 3, 3, x, y + 1.5, z, '#5e5a58'); B(parts, 2, 5.4, 2, x - 1.3, y + 2.7, z + .3, '#6a6562'); for (const a of [-1, 1]) for (const b of [-1, 1]) B(parts, .4, .6, .4, x - 1.3 + a * .8, y + 5.7, z + .3 + b * .8, '#6a6562'); for (const [a, b] of [[-1.3, 1.6], [-1.3, 3.4], [.7, 1.6], [1.7, 1.6]]) B(glow, .34, .7, .1, x + a, y + b, z + (a < 0 ? 1.34 : 1.54), '#ffc06a', 2.4); }
  const LH = [-9.5, 0, -80]; LH[1] = Math.max(1, land(LH[0], LH[2])); put(parts, new THREE.CylinderGeometry(.75, 1.15, 6, 20).translate(LH[0], LH[1] + 2.4, LH[2]), '#e8edf3'); put(parts, new THREE.CylinderGeometry(.96, 1.02, .9, 20).translate(LH[0], LH[1] + 3, LH[2]), '#c4283f'); put(parts, new THREE.ConeGeometry(.95, .9, 20).translate(LH[0], LH[1] + 6.9, LH[2]), '#c4283f'); put(glow, new THREE.CylinderGeometry(.5, .5, .9, 14).translate(LH[0], LH[1] + 5.9, LH[2]), '#fff0c8', 9);
  S.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({vertexColors: true, roughness: .72, metalness: .05}))); S.add(new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({vertexColors: true})));
  const beamM = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=pow(clamp(u.y,0.,1.),2.2)*.22;gl_FragColor=vec4(vec3(1.,.9,.68)*a,a);}'});
  const beam = new THREE.Group(); for (const s of [1, -1]) { const g = new THREE.ConeGeometry(3.6, 60, 20, 1, true); g.translate(0, -30, 0); g.rotateZ(s * Math.PI / 2); beam.add(new THREE.Mesh(g, beamM)); } beam.position.set(LH[0], LH[1] + 5.9, LH[2]); S.add(beam);

  /* Town lights on the hillside, and snow */
  const soft = (pos, cols, size, extra = '') => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {time, H}, vertexShader: `uniform float time,H;attribute vec3 color;varying vec3 c;varying float f;void main(){vec3 p=position;${extra} vec4 v=modelViewMatrix*vec4(p,1.);c=color;f=exp(-pow(length(v.xyz)*.0095,2.));gl_Position=projectionMatrix*v;gl_PointSize=clamp(${size}*H/-v.z,1.2,60.);}`, fragmentShader: 'varying vec3 c;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.1,1.,d))*f;gl_FragColor=vec4(c*a,a);}'})); m.frustumCulled = false; S.add(m); return m; };
  const H = {value: 800}, tl = [], tk = [];
  for (let i = 0; i < 2600; i++) { const left = rnd() < .9, x = left ? -14 - rnd() ** 1.4 * 52 : 24 + rnd() * 30, z = 2 - rnd() * 78, y = land(x, z); if (y < .8 || y > (left ? 13 : 5) || (x > -24 && z > -30)) continue; tl.push(x, y + .35 + rnd() * .5, z); const k = 1 + rnd() * 2.4; tk.push(...(rnd() < .82 ? [k, k * .52, k * .17] : [k * .7, k * .85, k])); }
  soft(tl, tk, '.42');
  const sp = [], sk = []; for (let i = 0; i < 1500; i++) { sp.push((rnd() - .5) * 34, rnd() * 16, 13 - rnd() * 34); const k = .25 + rnd() * .5; sk.push(k * .8, k * .92, k); }
  const flakes = soft(sp, sk, '.05', 'p.y=mod(p.y-time*(.35+fract(position.x*7.)*.35),16.);p.x+=sin(time*.4+position.z*2.)*.6;p.z+=cos(time*.3+position.x)*.4;');
  /* Low mist */
  const mist = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {time}, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + 'uniform float time;varying vec2 u;varying vec3 w;void main(){float n=fb(vec2(w.x*.07+time*.025+w.z,u.y*2.2-time*.01));float a=smoothstep(.3,.85,n)*smoothstep(0.,.12,u.y)*smoothstep(1.,.25,u.y)*smoothstep(0.,.15,u.x)*smoothstep(1.,.85,u.x)*.5;gl_FragColor=vec4(vec3(.1,.18,.31),a);}'});
  for (const [z, h] of [[-26, 7], [-44, 10], [-66, 13]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(130, h), mist); m.position.set(0, h / 2 - .4, z); S.add(m); }

  /* Water */
  const water = new Reflector(new THREE.PlaneGeometry(240, 230), {textureWidth: 1024, textureHeight: 1024, clipBias: .002, multisample: 0, shader: {name: 'water', uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, time: {value: 0}, lit: {value: new THREE.Color()}},
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 q;varying vec3 w;void main(){q=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform sampler2D tDiffuse;uniform float time;uniform vec3 lit;varying vec4 q;varying vec3 w;void main(){float D=length(w-cameraPosition);vec2 p=w.xz;float a=fb(p*vec2(.55,1.5)+vec2(time*.13,time*.3)),b=fb(p*vec2(1.1,2.6)-vec2(time*.17,-time*.21)+4.);vec2 n=vec2(a-.45,b-.45);
      vec2 u=q.xy/q.w;float amp=.085/(1.+D*.035);u+=vec2(n.x*.35,n.y)*amp;vec3 c=vec3(0.);float t=0.;for(int i=-3;i<=3;i++){float f=float(i),k=1.-abs(f)*.2;c+=texture2D(tDiffuse,clamp(u+vec2(n.y*.004*f,f*.0085),.001,.999)).rgb*k;t+=k;}c/=t;
      vec3 V=normalize(cameraPosition-w);float F=.28+.72*pow(clamp(1.-V.y,0.,1.),3.);vec3 o=mix(vec3(.004,.013,.03),c,F*.88)+lit*.05*exp(-length(p)*.32)*(.4+a);float g=1.-exp(-pow(D*.0125,2.));gl_FragColor=vec4(mix(o,vec3(.016,.04,.09),g),1.);}`}});
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -70); S.add(water);

  /* Light */
  S.add(new THREE.HemisphereLight('#4a74b8', '#0a0f1c', 1.15)); const moon = new THREE.DirectionalLight('#9cc4ff', 1.5); moon.position.set(16, 20, 4); S.add(moon);
  for (const i of [0, 1, 3]) { const l = new THREE.PointLight('#ff9d45', 34, 17, 1.7); l.position.set(lampAt[i][0] + .5, lampAt[i][1], lampAt[i][2]); S.add(l); }
  const holo = new THREE.PointLight('#fff', 60, 26, 1.6); holo.position.copy(CEN).setZ(1.2); S.add(holo);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.9, 5.2, 48, 1, true).translate(0, 3.3, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {k: {value: new THREE.Color()}}, vertexShader: 'varying vec2 u;varying float r;void main(){u=uv;vec4 v=modelViewMatrix*vec4(position,1.);r=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform vec3 k;varying vec2 u;varying float r;void main(){float a=pow(clamp(1.-u.y,0.,1.),2.4)*r*r*.16;gl_FragColor=vec4(k*a,a);}'})); S.add(cone);

  /* Soft dark halo so the points read against the town */
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 9.4), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {k: {value: 1}}, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(.006,.014,.036,.8*k*(1.-smoothstep(.3,1.,length(u))));}'})); halo.position.copy(CEN); halo.renderOrder = 1; S.add(halo);

  /* Points */
  const cache = {}, get = n => cache[n] ??= fill(n), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('s', new THREE.BufferAttribute(new Float32Array(N * 4).map(rnd), 4));
  const U = {m: {value: 0}, time, kA: {value: 0}, kB: {value: 0}, H, rot: {value: 0}, mouse: {value: new THREE.Vector2(9, 9)}, push: {value: 0}, intro: {value: 0}, cen: {value: CEN}, rad: {value: RAD}};
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `
attribute vec4 pA,cA,pB,cB,s;uniform float m,time,kA,kB,H,rot,push,intro,rad;uniform vec2 mouse;uniform vec3 cen;varying vec4 c;
vec4 place(vec4 p,float k){float t=time;
  if(k>2.5){float w=1.;if(p.y<-.7195){float b=fract((atan(p.z,p.x)+t*.9)/6.2832);w=.12+1.5*pow(b,5.);}else if(p.y<-.4&&p.y>-.7)w=.7+.3*sin(t*3.+p.x*20.);return vec4(p.x,p.y+(p.y>-.45?sin(t*.9)*.012+p.x*sin(t*.7)*.015:0.),p.z,w);}
  if(k>1.5){float f=fract(p.x+t*.035*(.7+.6*s.x)),e=smoothstep(.06,.94,f);return vec4(mix(-1.,1.,f),mix(p.y,p.z,e),(s.z-.5)*.22+.18*sin(f*6.28+p.y*3.),smoothstep(0.,.04,f)*smoothstep(1.,.96,f));}
  if(k>.5){float a=p.y+t*(p.x<.41?.1:.1/pow(p.x,1.5));vec3 o=vec3(cos(a),0.,sin(a))*p.x;float i=p.z;o=vec3(o.x,-o.z*sin(i),o.z*cos(i));float n=s.y*6.2832+(p.x<.41?0.:t*.02);if(p.x>.965)n=.6;o=vec3(o.x*cos(n)+o.z*sin(n),o.y,-o.x*sin(n)+o.z*cos(n));o.yz=mat2(.94,.34,-.34,.94)*o.yz;return vec4(o,(o.z<0.&&length(o.xy)<.41)?.12:1.);}
  return vec4(p.xyz+vec3(sin(t*.9+p.y*5.+s.x*6.)*.004,sin(t*1.1+p.x*4.)*.008,0.),1.);}
void main(){float d=smoothstep(s.x*.42,s.x*.42+.58,m);vec4 a=place(pA,kA),b=place(pB,kB);vec3 p=mix(a.xyz,b.xyz,d);float arc=sin(d*3.14159),g=s.y*6.2832+p.y*3.+time*.2;
  p+=vec3(cos(g),sin(g*1.3)*.8,s.z*1.4-.7)*arc*(.15+.9*s.z*s.z);
  float up=step(.955,s.w)*(1.-arc),lf=fract(time*.07*(.6+s.x)+s.y);p+=up*vec3(sin(time+s.x*9.)*.08,lf*.9,(s.z-.5)*.5);
  float I=smoothstep(s.x*.45,s.x*.45+.55,intro);p=mix(vec3(cos(g)*(1.2+s.z),-1.32+s.z*.1,sin(g)*(1.2+s.z)),p,I);
  p.xz=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*p.xz;
  vec4 v=viewMatrix*vec4(cen+p*rad,1.);vec4 z=viewMatrix*vec4(cen,1.);vec2 w=(v.xy-z.xy)/rad-mouse;float l=length(w)+.0001,r=max(0.,1.-l/.4);v.xy+=w/l*r*r*.2*rad*push;
  gl_Position=projectionMatrix*v;gl_PointSize=max(1.3,mix(pA.w,pB.w,d)*rad*H/-v.z*projectionMatrix[1][1]*(.9+.6*step(.985,s.x)));
  c=mix(cA,cB,d);c.a*=mix(a.w,b.w,d)*mix(1.,1.-lf,up)*(.35+.65*I)*(.82+.18*sin(time*2.+s.y*40.));}`, fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=c.a*(1.-smoothstep(.55,1.,d));gl_FragColor=vec4(c.rgb*a*1.25,a);}'})); pts.frustumCulled = false; pts.renderOrder = 2; S.add(pts);

  const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4})), bloom = new UnrealBloomPass(new THREE.Vector2(400, 300), .42, .7, .72); comp.addPass(new RenderPass(S, cam)); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W, V, q = Math.min(devicePixelRatio || 1, 1.75);
  const size = () => { W = innerWidth; V = canvas.clientHeight || innerHeight; R.setPixelRatio(q); R.setSize(W, V, false); comp.setPixelRatio(q); comp.setSize(W, V); cam.aspect = W / V; H.value = V * q; const small = W <= 820; cam.fov = small ? 50 : 42; cam.setViewOffset(W, V, small ? 0 : W * .11, small ? V * .19 : 0, W, V); cam.updateProjectionMatrix(); };
  addEventListener('resize', size); size();
  const glows = stops.map(s => col(s.dataset.glow)), gc = new THREE.Color(), eye = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3();
  const L = stops.length - 1, shot = i => i <= 0 ? [1.5, 2.5, 14.6, 0, 3.8] : i >= L ? [7, 9.5, 22, -1, 3.2] : [Math.sin(i * 1.9) * 1.5 - .7, 2 + (i % 3) * .75, 13.6 - (i % 2) * 1.1, 0, 3.75];
  let slow = 0;
  return {
    draw(pos, t, mouse, intro, zoom, dt) {
      const i = Math.min(L - 1, Math.max(0, Math.floor(pos))), f = clamp(pos - i), m = calm ? Math.round(f) : f, a = get(stops[i].dataset.shape), b = get(stops[i + 1].dataset.shape);
      for (const [n, x] of [['pA', a.p], ['cA', a.c], ['pB', b.p], ['cB', b.c]]) if (geo.attributes[n] != x) geo.setAttribute(n, x);
      time.value = t; U.m.value = m; U.kA.value = kind[stops[i].dataset.shape] || 0; U.kB.value = kind[stops[i + 1].dataset.shape] || 0; U.intro.value = intro; U.rot.value = calm ? -.15 : Math.sin(t * .28) * .3 + mouse.sx * .35;
      const e = f * f * (3 - 2 * f), A = shot(i), Z = shot(i + 1), k = A.map((x, j) => lerp(x, Z[j], e)), small = W <= 820 ? 1.12 : 1;
      eye.set(k[0] * (small > 1 ? .55 : 1) + mouse.sx * 1.1, k[1] - mouse.sy * .6, k[2] * small + (1 - intro) * 7); look.set(k[3], k[4], 0); eye.lerp(look, zoom * .32); cam.position.copy(eye); cam.lookAt(look); halo.quaternion.copy(cam.quaternion); halo.material.uniforms.k.value = i == L - 1 ? 1 - e : intro;
      gc.copy(glows[i]).lerp(glows[i + 1], e); holo.color.copy(gc); holo.intensity = 62 * intro * (1 + .06 * Math.sin(t * 3)); cone.material.uniforms.k.value.copy(gc); water.material.uniforms.time.value = t; water.material.uniforms.lit.value.copy(gc);
      beam.rotation.y = t * .35; dory.position.y = -.08 + Math.sin(t * .9) * .05; dory.rotation.z = Math.sin(t * .7) * .035;
      cam.updateMatrixWorld(); v.copy(CEN).applyMatrix4(cam.matrixWorldInverse); const hh = -v.z / cam.projectionMatrix.elements[5], hw = -v.z / cam.projectionMatrix.elements[0], c = v.copy(CEN).project(cam);
      U.mouse.value.set((mouse.x / W * 2 - 1 - c.x) * hw / RAD, (1 - mouse.y / V * 2 - c.y) * hh / RAD); U.push.value = mouse.on;
      this.spot = [(c.x + 1) / 2 * W, (1 - c.y) / 2 * V, RAD / hh * V / 2]; comp.render(dt);
      if (dt > .03) { if (++slow > 45 && q > .8) { q = Math.max(.8, q * .8); slow = 0; size(); } } else slow = Math.max(0, slow - 2);   // keep it smooth on slower machines
    }, warm: () => stops.forEach((s, i) => setTimeout(() => get(s.dataset.shape), 300 + i * 60)),
  };
};

let scene = null;
try { scene = world($('#world')); scene.warm(); document.body.classList.add('ready'); } catch (e) { console.error(e); }

/* ---------- Name and index ---------- */
const letters = $$('h1>span').flatMap(l => { const w = l.textContent; l.textContent = ''; return [...w].map(ch => { const i = document.createElement('i'); i.textContent = ch; l.append(i); return {i, w: calm ? 78 : 50, on: -1}; }); });
const place = () => letters.forEach(l => { const r = l.i.getBoundingClientRect(); l.x = r.left + r.width / 2; l.y = r.top + r.height / 2; });
const index = $('.index'), named = stops.filter(s => s.dataset.name);
named.forEach(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.textContent = s.dataset.short; a.setAttribute('aria-label', s.dataset.name); index.append(a); });

/* ---------- Loop ---------- */
const mouse = {x: -999, y: -999, on: 0, sx: 0, sy: 0}; let mx = 0, my = 0, live = false, T = 20, last = performance.now(), t0 = last, pos = 0, zoom = 0, open = false, first = true, was = '', still = '';
addEventListener('pointermove', e => { if (e.pointerType == 'touch') return; mouse.x = e.clientX; mouse.y = e.clientY; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; live = true; });
document.documentElement.addEventListener('pointerleave', () => { live = false; mx = my = 0; });
const path = $('.lead-line path'), dot = $('.lead-line circle'), topbar = $('.top'), copies = stops.map(s => $('.copy', s));
const frame = now => {
  const real = Math.max(0, now - last) / 1000, dt = Math.min(.05, real); last = now; if (!calm) T += dt; const vh = innerHeight, tops = stops.map(s => s.getBoundingClientRect().top), sr = solid.getBoundingClientRect();
  let to = 0; for (let k = 1; k < tops.length; k++) { const prev = k == tops.length - 1 ? vh : tops[k - 1] + stops[k - 1].offsetHeight, v = clamp(1 - tops[k] / vh); if (v > 0) to = k - 1 + v; }
  pos = calm || first ? to : lerp(pos, to, 1 - Math.exp(-dt * 6)); first = false; if (Math.abs(pos - to) < .0005) pos = to;
  zoom = calm ? +open : lerp(zoom, +open, 1 - Math.exp(-dt * 5)); const ease = 1 - Math.exp(-dt * 4); mouse.sx += (mx - mouse.sx) * ease; mouse.sy += (my - mouse.sy) * ease; mouse.on += ((live && !calm && !open ? 1 : 0) - mouse.on) * .1;
  const intro = calm ? 1 : clamp((now - t0 - 300) / 2600), hidden = sr.top <= 0 && sr.bottom >= vh, key2 = [pos, zoom, innerWidth, vh].join();
  if (scene && !hidden && (!calm || key2 != still)) { still = key2; scene.draw(Math.min(pos, stops.length - 1.00001), T, mouse, 1 - (1 - intro) ** 3, zoom, real); }
  stops.forEach((s, k) => { if (tops[k] > vh * 1.2 || tops[k] < -s.offsetHeight) return; const end = tops[k] + s.offsetHeight, on = k == 0 ? clamp((end - vh * .55) / (vh * .4)) : clamp(1 - tops[k] / (vh * .4)) * (k == stops.length - 1 ? 1 : clamp((end - vh * .55) / (vh * .4))); s.style.setProperty('--on', on.toFixed(3)); s.on = on; });
  const mid = stops.findIndex((s, k) => tops[k] <= vh * .4 && tops[k] + s.offsetHeight > vh * .4), over = sr.top <= 34 && sr.bottom > 34, off = mid < 0 || (sr.top < vh && sr.bottom > 0) || mid == stops.length - 1;
  if (scene?.spot && mid > 0 && !off && !open && innerWidth > 820) { const h = $('h2', stops[mid]).getBoundingClientRect(), [x, y, r] = scene.spot, a = h.left - 18, b = h.top + Math.min(h.height / 2, 40), sx = x + r * .82, sy = y - r * .42; path.setAttribute('d', `M${sx},${sy}L${Math.max(sx + 20, a - 60)},${b}L${a},${b}`); dot.setAttribute('cx', sx); dot.setAttribute('cy', sy); path.parentNode.style.opacity = stops[mid].on; } else path.parentNode.style.opacity = 0;
  if (tops[0] > -vh && !calm) { if (((now / 160) | 0) != place.k) { place.k = (now / 160) | 0; place(); } letters.forEach((l, n) => { const near = live ? Math.exp(-((l.x - mouse.x) ** 2 + ((l.y - mouse.y) * .8) ** 2) / 20000) : 0, w = now - t0 < 900 + n * 70 ? 50 : 78 + 50 * near; l.w += (w - l.w) * .1; const v = Math.round(l.w * 2) / 2; if (v != l.on) { l.on = v; l.i.style.fontStretch = v + '%'; } }); }
  const key = [mid, over, off].join(); if (key != was) { was = key; topbar.classList.toggle('plain', over); index.classList.toggle('off', off); [...index.children].forEach((a, n) => named[n] == stops[mid] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

/* ---------- Project pages ---------- */
const dlg = $('#viewer'), media = $('.media', dlg), slot = $('.slot', dlg), next = $('.next', dlg); let cur = 0;
const show = n => { cur = n; const s = named[n], m = $('.more', s), f = m.dataset.media; $('#viewer-t').textContent = s.dataset.name; slot.replaceChildren(...[...m.children].map(x => x.cloneNode(true))); const first = $('.links a', slot); if (first) first.className = 'button'; dlg.style.setProperty('--glow', s.dataset.glow);
  media.replaceChildren(); if (f) { const vid = /\.(mp4|mov)$/.test(f), e = document.createElement(vid ? 'video' : 'img'); e.src = f; if (vid) { e.controls = e.muted = e.loop = e.playsInline = true; e.autoplay = !calm; } else e.alt = m.dataset.cap; media.append(e); }
  $('figcaption', dlg).textContent = m.dataset.cap; $('.sheet', dlg).classList.toggle('solo', !f); next.textContent = 'Next: ' + named[(n + 1) % named.length].dataset.name; dlg.scrollTop = 0; };
$$('[data-view]').forEach((b, n) => b.onclick = () => { show(n); dlg.showModal(); open = true; });
const jump = n => scrollTo({top: named[n].offsetTop + innerHeight * .1, behavior: 'instant'});
next.onclick = () => { show((cur + 1) % named.length); jump(cur); }; $('.back', dlg).onclick = () => dlg.close(); dlg.onclose = () => { open = false; media.replaceChildren(); $$('[data-view]')[cur].focus({preventScroll: true}); };

/* ---------- Skills and timeline ---------- */
const uses = {
  Python: ['Ocean Navigator', 'Northstar', 'Weather prediction', 'The Baby Spike', 'Migration flows', 'Who AI pictures at work', 'Desired Grade Calculator'], PyTorch: ['Northstar'], React: ['Ocean Navigator', 'Northstar', 'Avalon Cart', 'Task manager'], MLflow: ['Northstar'], TypeScript: ['Northstar'], JavaScript: ['Ocean Navigator', 'Avalon Cart', 'Task manager', 'Weather App'], Java: ['Four'], PostgreSQL: ['Task manager'], 'Node.js': ['Avalon Cart', 'Task manager'],
  Pandas: ['Weather prediction', 'The Baby Spike', 'Migration flows', 'Who AI pictures at work'], 'scikit-learn': ['Weather prediction'], 'Express.js': ['Task manager'], NumPy: ['The Baby Spike', 'Migration flows'], Matplotlib: ['Weather prediction', 'The Baby Spike', 'Migration flows', 'Who AI pictures at work'], Firebase: ['Avalon Cart'], AWS: ['Avalon Cart'], Swing: ['Four'], 'HTML and CSS': ['Avalon Cart', 'Weather App'],
};
const words = $('.words'), used = $('.used');
const pick = b => { [...words.children].forEach(x => x.setAttribute('aria-pressed', x == b)); used.textContent = 'I used ' + b.textContent + ' in'; uses[b.textContent].forEach(p => { const a = document.createElement('a'), s = named.find(x => x.dataset.name == p); a.textContent = p; a.href = '#' + (s ? s.id : p == 'Ocean Navigator' ? 'experience' : 'more'); used.append(' ', a); }); };
Object.keys(uses).forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.onclick = () => pick(b); words.append(b); }); pick(words.firstChild);
const y0 = 2021, d = new Date(), today = d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12, y1 = Math.max(2027, Math.ceil(today)), yrs = $('.years'); yrs.style.gridTemplateColumns = `repeat(${y1 - y0},1fr)`;
for (let y = y0; y < y1; y++) { const s = document.createElement('span'); s.textContent = y; yrs.append(s); }
$$('.gantt details').forEach(e => { const a = +e.dataset.from, b = e.dataset.to == 'now' ? today : +e.dataset.to, i = $('i', e); i.style.setProperty('--a', (a - y0) / (y1 - y0) * 100 + '%'); i.style.setProperty('--w', (b - a) / (y1 - y0) * 100 + '%'); });
