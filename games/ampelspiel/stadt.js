import * as THREE from '../shared/vendor/three.module.min.js';
/* Ampelstadt – Mockup.
   Leistungsidee: alles Unbewegte steckt in EINEM Mesh, Schatten sind einmalig in eine Textur
   gemalt, Licht wird pro Ecke gerechnet, Autos sind Instanzen. Kein Schattenwurf zur Laufzeit. */
const SPIEL = document.getElementById('spiel'), VORLAGE = SPIEL.innerHTML, MERK = {};
let ac = null, loud = true;
// Einstellungen für Erwachsene (Zahnrad gedrückt halten). Sie bleiben auf dem Gerät gespeichert, wenn der Browser das erlaubt.
const EINST = { verkehr: 1, geduld: 1, anpassen: true, bilder: true };
try { const e = JSON.parse(localStorage.getItem('ampelstadt') || '{}'); for (const k of ['verkehr', 'geduld']) if ([0, 1, 2].includes(e[k])) EINST[k] = e[k]; for (const k of ['anpassen', 'bilder']) if (typeof e[k] === 'boolean') EINST[k] = e[k]; } catch (_) {}
const MAX_AUTOS = [13, 18, 25], GEDULD = [[25, 50], [15, 30], [8, 16]], RUHE = 300;      // Autos zugleich; ab wann genervt, ab wann rot; Sekunden, bis der Verkehr voll angewachsen ist
const starte = ORT => {
const T = THREE, HAF = ORT === 'hafen', BER = ORT === 'berg', STA = !HAF && !BER, ENDE = new AbortController(); let dead = false;
SPIEL.innerHTML = VORLAGE;
T.ColorManagement.enabled = false;
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Maße ---------- */
const RZ = 2, HALF = 2.4, LANE = 1.2, STOP = 3.7;       // Hauptstraße, Straßenbreite, Spur, Haltelinie
const EX = 33, EZ = 21;                                   // Inselgröße
const NX = [-21, -5, 22], RAILX = 8.5;
// Straßennetz der Städte ohne Raster: [Kreuzung, Himmelsrichtung, Kreuzung oder null, Richtung, Zwischenpunkte]. Straßen verlassen Kreuzungen gerade und schwingen dann frei.
const NETZE = {
  hafen: [[-21, 'O', -5, 'W', []], [-5, 'O', 8.5, 'W', []], [8.5, 'O', 22, 'W', []], [22, 'O', null, '', [[29.4, 1.2], [32.4, -.5], [34.6, -.6]]], [-21, 'W', null, '', [[-27.4, 1.6], [-31, -2], [-30, -8], [-31, -12], [-32.8, -13.3], [-34.6, -13.4]]],
    [-21, 'S', null, '', [[-21, 22.6]]], [-5, 'S', null, '', [[-5, 22.6]]], [22, 'S', null, '', [[22, 22.6]]], [22, 'N', null, '', [[22, -22.6]]], [-5, 'N', null, '', [[-5.5, -5.4], [-8.8, -9.8], [-12.9, -12.8], [-15, -17], [-15, -20.6], [-15, -22.6]]]],
  berg: [[-21, 'O', -5, 'W', []], [-5, 'O', 8.5, 'W', []], [8.5, 'O', 22, 'W', []], [22, 'O', null, '', [[34.6, 2]]], [-21, 'W', null, '', [[-34.6, 2]]], [-21, 'S', null, '', [[-21, 22.6]]], [-5, 'S', null, '', [[-5, 22.6]]], [22, 'S', null, '', [[22, 22.6]]], [22, 'N', null, '', [[22, -22.6]]],
    [-5, 'N', null, '', [[-5.9, -6.3], [-10, -8.7], [-17, -8.6], [-24, -8.2], [-28.7, -10.4], [-28.6, -14.7], [-24, -16.8], [-17.5, -16], [-12.6, -16.3], [-9.8, -18.8], [-9.5, -22.6]]]]
}, SEITE = { N: [0, -1], S: [0, 1], O: [1, 0], W: [-1, 0] };
const WEGE = NETZE[ORT] && NETZE[ORT].map(([a, s, b, t, mitte]) => { const rand = (x, d, u) => { const q = x === RAILX ? 3.1 : 3.7; return [x + SEITE[d][0] * (q + u), 2 + SEITE[d][1] * (q + u)]; }, gerade = !mitte.length || mitte.length === 1 && b === null;
  const pts = [rand(a, s, 0), ...(gerade ? [] : [rand(a, s, 1.2)]), ...mitte, ...(b === null ? [] : [...(gerade ? [] : [rand(b, t, 1.2)]), rand(b, t, 0)])], c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = gerade ? 1 : 70;
  return { a, s, b, t, gerade, len: c.getLength(), p: c.getSpacedPoints(n).map(q => [q.x, q.z]) }; });
const versetzt = (p, o) => p.map((q, i) => { const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, p.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - (b[1] - a[1]) / l * o, q[1] + (b[0] - a[0]) / l * o]; });      // o > 0: rechts der Fahrtrichtung
const strecke = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u); };
const abstand = (x, z) => WEGE ? Math.min(...WEGE.map(w => Math.min(...w.p.slice(1).map((q, i) => strecke([x, z], w.p[i], q))))) : 99;      // bis zur Mitte der nächsten Straße
const armeVon = x => WEGE ? WEGE.flatMap(w => [w.a === x ? w.s : '', w.b === x ? w.t : '']).join('') : 'NOSW';
const AZ = HAF ? -0.52 : BER ? 0.66 : 0.36, EL = BER ? 0.74 : 0.84;                               // Blickrichtung
const SUNX = 0.55, SUNZ = -0.5;                           // Schatten je Höheneinheit

/* ---------- Renderer ---------- */
const canvas = $('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = T.LinearSRGBColorSpace;
renderer.sortObjects = true;
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(26, 1, 20, 320);

/* ---------- Shader ---------- */
const litMat = new T.ShaderMaterial({
  vertexShader: `
    attribute vec4 paint; varying vec3 vC;
    void main(){
      vec4 p = vec4(position,1.); vec3 n = normal; vec3 c = paint.rgb;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = normalize(mat3(instanceMatrix) * n);
        #ifdef USE_INSTANCING_COLOR
          c = mix(c, c * instanceColor, paint.a);
        #endif
      #endif
      p = modelMatrix * p; n = normalize(mat3(modelMatrix) * n);
      float sun = max(dot(n, vec3(-.441,.802,.401)), 0.);
      vec3 l = mix(vec3(.50,.47,.56), vec3(.62,.70,.80), n.y*.5+.5) + ${HAF ? 'vec3(.70,.55,.34)' : BER ? 'vec3(.56,.52,.44)' : 'vec3(.62,.54,.40)'}*sun;
      vC = c * l;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.); }`
});
const flatMat = (tex, extra = {}) => new T.ShaderMaterial(Object.assign({
  uniforms: { map: { value: tex } },
  vertexShader: `
    attribute vec4 paint; attribute float tief; varying vec3 vC; varying vec2 vU;
    void main(){ vC = paint.rgb; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w * (1. - .004 * tief); }`,
  fragmentShader: `uniform sampler2D map; varying vec3 vC; varying vec2 vU;
    void main(){ vec2 d = abs(vU - .5); gl_FragColor = vec4(vC * (max(d.x, d.y) > .497 ? vec3(1.) : texture2D(map, vU).rgb), 1.); }`
}, extra));
const colMat = new T.ShaderMaterial({                     // flache, einfarbige Instanzen am Boden
  depthWrite: false,
  vertexShader: `varying vec3 vC; void main(){ vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.); }`
});
const spriteMat = (tex, extra) => new T.ShaderMaterial(Object.assign({
  uniforms: { map: { value: tex } },
  vertexShader: `
    varying vec2 vU; varying vec3 vC;
    void main(){ vC = instanceColor; vU = uv; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vC;
    void main(){ gl_FragColor = texture2D(map, vU) * vec4(vC,1.); }`
}, extra));

/* ---------- Baukasten ---------- */
const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const G = {
  box: new T.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl: new T.CylinderGeometry(1, 1, 1, 14).toNonIndexed(),
  cone: new T.ConeGeometry(1, 1, 10).toNonIndexed(),
  taper: new T.CylinderGeometry(.6, 1, 1, 12).toNonIndexed(),
  ball: new T.IcosahedronGeometry(1, 1),
  puff: new T.IcosahedronGeometry(1, 2),
  quad: new T.PlaneGeometry(1, 1).toNonIndexed()
};
{ // Satteldach, First entlang x, Grundfläche 1x1, Höhe 1
  const a = [-.5, 0, .5], b = [.5, 0, .5], c = [-.5, 0, -.5], d = [.5, 0, -.5], e = [-.5, 1, 0], f = [.5, 1, 0];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([a, b, f, a, f, e, d, c, e, d, e, f, c, a, e, b, d, f].flat(), 3));
  g.computeVertexNormals(); G.roof = g;
}
const roundBox = (w, h, d, r) => {
  const g = new T.BoxGeometry(2, 2, 2, 3, 3, 3).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal;
  const H = [w / 2, h / 2, d / 2];
  r = Math.min(r, H[0], H[1], H[2]);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], inn = [], o = [];
    for (let k = 0; k < 3; k++) { const s = Math.sign(q[k]), e = Math.abs(q[k]) > .9; inn[k] = s * (H[k] - r); o[k] = e ? s : 0; }
    const l = Math.hypot(...o) || 1;
    n.setXYZ(i, o[0] / l, o[1] / l, o[2] / l);
    p.setXYZ(i, inn[0] + o[0] / l * r, inn[1] + o[1] / l * r, inn[2] + o[2] / l * r);
  }
  return g;
};
const hulls = [];                                          // Schattenflächen für die Textur
const hull = pts => {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = list => {
    const r = [];
    for (const p of list) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p); }
    r.pop(); return r;
  };
  return half(pts).concat(half(pts.slice().reverse()));
};
class Build {
  constructor(still) { this.p = []; this.n = []; this.c = []; this.still = still; }
  add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new T.Vector3(sx, sy, sz));
    const nm = new T.Matrix3().getNormalMatrix(m), P = geo.attributes.position, N = geo.attributes.normal;
    const v = new T.Vector3(), c = rgb(color), sh = [];
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      const ao = this.still ? .8 + .2 * clamp(v.y / 1.8, 0, 1) : .86 + .14 * clamp(v.y / .7, 0, 1);
      if (this.still && !o.noShadow && !this.hoch) sh.push([v.x + Math.max(v.y, 0) * SUNX, v.z + Math.max(v.y, 0) * SUNZ]);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c[0] * ao, c[1] * ao, c[2] * ao, o.tint ? 1 : 0);
    }
    if (sh.length) hulls.push(hull(sh));
    return this;
  }
  box(col, x, y, z, w, h, d, o) { return this.add(G.box, col, x, y + h / 2, z, w, h, d, o); }   // y = Unterkante
  rbox(col, x, y, z, w, h, d, r = .12, o) { return this.add(roundBox(w, h, d, r), col, x, y + h / 2, z, 1, 1, 1, o); }
  cyl(col, x, y, z, r, h, o) { return this.add(G.cyl, col, x, y + h / 2, z, r, h, r, o); }
  winS(col, x, y, z, w, h) { return this.add(G.quad, col, x, y, z + .03, w, h, 1, { noShadow: 1 }); }
  winW(col, x, y, z, w, h) { return this.add(G.quad, col, x - .03, y, z, w, h, 1, { ry: -Math.PI / 2, noShadow: 1 }); }
  winE(col, x, y, z, w, h) { return this.add(G.quad, col, x + .03, y, z, w, h, 1, { ry: Math.PI / 2, noShadow: 1 }); }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('paint', new T.Float32BufferAttribute(this.c, 4));
    return g;
  }
  mesh() { const m = new T.Mesh(this.geo(), litMat); scene.add(m); return m; }
}
const inst = (geo, mat, n, order = 0) => {
  const m = new T.InstancedMesh(geo, mat, n);
  m.setColorAt(0, new T.Color(1, 1, 1)); m.instanceColor.array.fill(1);
  m.frustumCulled = false; m.renderOrder = order; m.count = 0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(m); return m;
};
const put = (mesh, i, x, y, z, c = 1, s = 0, sx = 1, sy = sx, sz = sx) => {      // c,s = cos/sin der Drehung um y
  const a = mesh.instanceMatrix.array, k = i * 16;
  a[k] = c * sx; a[k + 1] = 0; a[k + 2] = -s * sx; a[k + 3] = 0;
  a[k + 4] = 0; a[k + 5] = sy; a[k + 6] = 0; a[k + 7] = 0;
  a[k + 8] = s * sz; a[k + 9] = 0; a[k + 10] = c * sz; a[k + 11] = 0;
  a[k + 12] = x; a[k + 13] = y; a[k + 14] = z; a[k + 15] = 1;
};
const tone = (mesh, i, c) => { const a = mesh.instanceColor.array; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; };
const flush = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

/* ---------- Gleis ---------- */
const railCurve = new T.CatmullRomCurve3((HAF ? [[8.5, -27], [8.5, -12], [8.5, -5], [8.5, 2], [8.7, 8], [9.4, 14], [9.4, 21], [9.8, 29], [10, 41], [9, 54]] : BER ? [[8.5, -27], [8.5, -12], [8.5, -5], [8.5, 2], [8.6, 8], [9.6, 14], [11.6, 21.5], [13.6, 29], [14.6, 38], [14.8, 52]] : [[8.5, -20], [8.5, -12], [8.5, -5], [8.5, 2], [8.6, 8], [9.6, 14], [11.6, 21.5]]).map(p => new T.Vector3(p[0], 0, p[1])));
const RAIL = railCurve.getSpacedPoints(160).map(p => [p.x, p.z]), RL = railCurve.getLength();
const onRail = (s, out) => {
  const f = clamp(s / RL, 0, .9999) * 160, i = Math.floor(f), t = f - i, a = RAIL[i], b = RAIL[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.dx = (b[0] - a[0]) / l; out.dz = (b[1] - a[1]) / l; return out;
};
const railAt = z => { let s = 0; while (onRail(s, tmpR).z < z) s += .05; return s; };
const tmpR = {};
const RSTOP = railAt(RZ - 3.6), RCLEAR = railAt(RZ + 3);

/* ---------- Boden ---------- */
const gp = [], gc = [], gu = [];
const W = HAF ? 88 : 68, H = HAF ? 60 : 44;                                      // Fläche der Schattentextur
const gv = (x, y, z, c, side) => { gp.push(x, y, z); gc.push(c[0], c[1], c[2], 1); side ? gu.push(0.001, 0.001) : gu.push(x / W + .5, .5 - z / H); };
const WINTER = { 0xe3d8c6: 0xdde5ee, 0xeadfcd: 0xe2e9f1, 0xd9d3cc: 0xd5dce6, 0xf0e2c4: 0xd9e2ec, 0xf7edd6: 0xe9eff6, 0xdccfb8: 0xd3dce7, 0xf3e6c0: 0xbccfe6, 0xc3b49f: 0xd5dce5, 0xd6cab6: 0xd8dfe8, 0xe9dfd0: 0xd9e1ea };
const poly = (pts, col, y = 0) => { const c = rgb(BER && WINTER[col] || col); for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) gv(p[0], y, p[1], c); };
const rect = (x0, z0, x1, z1, col) => poly([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], col);
const oval = (x, z, rx, rz, col, n = 28) => poly(Array.from({ length: n }, (_, i) => { const a = -i / n * 6.2832; return [x + Math.cos(a) * rx, z + Math.sin(a) * rz]; }), col);
const rrect = (ex, ez, r) => { const o = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= 8; i++) { const a = -(q + i / 8) * Math.PI / 2, cx = (q === 0 || q === 3 ? 1 : -1) * (ex - r), cz = (q < 2 ? -1 : 1) * (ez - r); o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; };
const isle = rrect(EX, EZ, 4);
const glatt = pts => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1])), true, 'centripetal').getPoints(pts.length * 5).slice(0, -1).map(p => [p.x, p.z]);
const flaeche = (pts, col) => { const c = rgb(col), v = pts.map(p => new T.Vector2(p[0], p[1])); for (const t of T.ShapeUtils.triangulateShape(v, [])) { const q = t.map(i => pts[i]), k = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0 ? [0, 2, 1] : [0, 1, 2]; for (const i of k) gv(q[i][0], 0, q[i][1], c); } };
// Hafenstadt: Küste im offenen Meer. Die Straßen enden in Felstunneln, dazwischen liegen Buchten.
const KUESTE = HAF && glatt([[-41, -70], [-40.5, -20], [-40, -14], [-39, -7.5], [-40, -1], [-40.5, 4], [-37, 8.4], [-32.5, 9.4], [-28, 9.8], [-26.7, 12], [-26.7, 18], [-27.4, 23], [-26, 28], [-21, 29.6], [-16.4, 28], [-15.6, 23.4], [-13, 21.2], [-10.8, 22.6], [-9.8, 27], [-5, 29], [-.6, 27], [.6, 22.4], [3.4, 19.4], [6.2, 16.5], [7.4, 11], [12, 7.6], [17.6, 8.6], [18.4, 14], [17.6, 21], [17, 27], [22, 30], [27.4, 28], [29.4, 23], [35, 21], [44, 23], [58, 20], [80, 22], [80, -70]]);
const imLand = (x, z) => { let k = false; for (let i = 0, j = KUESTE.length - 1; i < KUESTE.length; j = i++) { const [a, b] = KUESTE[i], [c, d] = KUESTE[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) k = !k; } return k; };
if (HAF) {
  poly([[-130, -90], [-130, 110], [130, 110], [130, -90]], 0x1f9fc6);
  const saum = (o, col) => KUESTE.forEach((p, i) => { const q = KUESTE[(i + 1) % KUESTE.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); if (p[1] < -60 || p[0] > 70) return; oval(p[0], p[1], o, o, col, 14); const a = -dz / l * o, b = dx / l * o; poly([[p[0] + a, p[1] + b], [q[0] + a, q[1] + b], [q[0] - a, q[1] - b], [p[0] - a, p[1] - b]], col); poly([[p[0] - a, p[1] - b], [q[0] - a, q[1] - b], [q[0] + a, q[1] + b], [p[0] + a, p[1] + b]], col); });
  saum(7, 0x2bb0d0); saum(4.2, 0x44c5d8); saum(2.2, 0x7fdde0); saum(.75, 0xf4fffb); saum(.35, 0xf7e6b8);
  flaeche(KUESTE, 0xf3dfab);
}
{
  const wall = (y0, y1, in0, in1, col) => { const c = rgb(col), d = c.map(v => v * .86); isle.forEach((p, i) => { const q = isle[(i + 1) % isle.length], f = (a, k) => [a[0] * k, a[1] * k], A = f(p, in0), B = f(q, in0), C = f(p, in1), D = f(q, in1);
    const nz = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]) ? c : d; for (const [v, y] of [[A, y0], [C, y1], [B, y0], [B, y0], [C, y1], [D, y1]]) gv(v[0], y, v[1], nz, 1); }); };
if (BER) {
  rect(-EX, -EZ, EX, EZ, 0xf1f6fc); for (let i = 0; i < 44; i++) oval((rnd() - .5) * 60, (rnd() - .5) * 36, 1 + rnd() * 2.6, .7 + rnd() * 1.4, rnd() > .5 ? 0xffffff : 0xe3ecf6, 14);
  rect(17.75, -EZ, 18.5, -.6, 0xffffff); rect(17.85, -EZ, 18.4, -.6, 0x9fd8ee); for (let i = 0; i < 9; i++) rect(17.95 + rnd() * .15, -19 + i * 2, 18.3, -18.5 + i * 2, 0xd6f1fa); poly([[17.8, 5.4], [16.6, 7.6], [17.4, 8], [18.5, 5.4]], 0x9fd8ee);   // Gletscherbach
} else if (!HAF) {
  wall(-3, -5.2, .985, .93, 0x9a6a48); wall(-1, -3, 1, .985, 0xb98055); wall(0, -1, 1, 1, 0x6fbf4e);
  poly(isle, 0x8fd460);
  for (let i = 0; i < 46; i++) oval((rnd() - .5) * 58, (rnd() - .5) * 35, 1 + rnd() * 2.4, .7 + rnd() * 1.4, rnd() > .5 ? 0x99dc69 : 0x86cb58, 14);
} else {
  const OL = 0x9dba58; rect(-40, -22, -17.5, -1.4, OL); rect(-40, -1.6, -24.4, 5.6, OL); oval(-21.5, -9.6, 2.6, 2.2, 0xfaeed4); oval(-21.5, -9.6, 2.2, 1.8, 0xeadfcd); rect(-18, -9, -8, -1, OL); rect(-18.6, -15.8, -8.4, -8.4, OL); rect(10.4, -22, 19, -1, OL); rect(25, -22, 34, -1, OL); rect(25, 5, 34, 20, OL); rect(-24.6, 21, -17.4, 27, OL); rect(-8.6, 21, -1.4, 26.5, OL); rect(18.6, 21, 26, 27.5, OL);
  for (let i = 0; i < 60; i++) { const x = -38 + rnd() * 72, z = -20 + rnd() * 46; if (imLand(x, z)) oval(x, z, .6 + rnd() * 1.6, .5 + rnd(), rnd() > .5 ? 0xa9c263 : 0xe2cf8f, 12); }
}
  const S = HAF ? 0xfaeed4 : 0xe9dfd0, R = HAF ? 0x857f86 : 0x5d6675, L = 0xf7f3ea, K = HALF + 1;
  // Plätze
  rect(-18.6, HAF ? -21 : -17, -8.6 + 1.2, -.4, 0xe3d8c6); rect(-2.6, -15, 7, -.4, 0xeadfcd); rect(24.4, -11.5, 32, -.4, 0xd9d3cc);
  rect(-18, 6.4, -8, 19, 0xeadfcd);
  if (HAF) { rect(-1.6, -21, 6.9, -.4, 0xeadfcd); for (let i = 0; i < 12; i++) oval(rnd() * 6 - .5, 6.5 + rnd() * 13, .5 + rnd(), .3 + rnd() * .5, 0xf0d596, 12); }
  else { oval(2, 13, 4.6, 5.4, 0xf0e2c4); oval(2, 13, 3.8, 4.6, 0xf7edd6); }
if (!HAF) {
  oval(14.7, 9.1, 3.5, 3.5, BER ? 0xffffff : 0xf0dfae); oval(14.7, 9.1, 2.9, 2.9, BER ? 0xa9ddf0 : 0x4fb9e3); oval(14.5, 8.9, 2.2, 2.2, BER ? 0xbce7f6 : 0x63c8ec); if (BER) for (const [x, z, a] of [[14, 8, .5], [15.2, 10, .5], [15.6, 8.2, -.6], [13.6, 10, -.4], [14.8, 9.2, 1.1]]) { const c = Math.cos(a) * .8, q = Math.sin(a) * .8, u = -q * .05, v = c * .05; poly([[x - c - u, z - q - v], [x - c + u, z - q + v], [x + c + u, z + q + v], [x + c - u, z + q - v]], 0xf4fcff); }
}
  rect(10.6, -11.4, 18.4, -1.4, 0xdcc9a6); rect(14, -11.4, 16.8, -1.4, 0xc9b48e);
if (!HAF) {
  for (let i = 2; i < 7; i++) rect(25 + i, 13.6, 25.6 + i, 19, 0xb98a55);
} else {
  rect(24.6, 5.4, 32.4, 19.4, 0xc9c6c0); for (let i = 0; i < 6; i++) rect(25.4, 6 + i * 2.4, 32, 6.1 + i * 2.4, 0xb7b3ac);
}
  // Naturkundemuseum mit Ausstellungsplatz und Ladebucht
  rect(HAF ? -31 : -32.4, 6, -24, HAF ? 9.4 : 19.6, 0xeadfcd); if (HAF) { rect(-26.6, 9, -24, 19.6, 0xeadfcd); for (const z of [11.2, 13.85, 16.55, 19.2]) rect(-31, z - .3, -26.9, z + .4, 0xb98a55); } else { rect(-31.8, 11.2, -26.8, 19.2, 0xdccfb8); for (const z of [12.5, 15.2, 17.9]) rect(-31.6, z - 1, -27, z + 1, 0xf3e6c0); }
if (WEGE) {
  const band = (w, h, col) => { const u = versetzt(w.p, h), v = versetzt(w.p, -h); for (let i = 0; i < w.p.length - 1; i++) poly([u[i], u[i + 1], v[i + 1], v[i]], col); }, P = [...NX, RAILX];
  const kreuz = (h, col) => { for (const x of P) { rect(x - h, RZ - h, x + h, RZ + h, col); for (const c of armeVon(x)) { const [a, b] = SEITE[c], e = 3.75; rect(Math.min(x + a * e, x) - (a ? 0 : h), Math.min(RZ + b * e, RZ) - (b ? 0 : h), Math.max(x + a * e, x) + (a ? 0 : h), Math.max(RZ + b * e, RZ) + (b ? 0 : h), col); } } };
  for (const [h, col] of [[K, S], [HALF, R]]) { WEGE.forEach(w => band(w, h, col)); kreuz(h, col); }
  for (const w of WEGE) { const n = Math.max(1, Math.round(w.len / 1.7)), at = u => { const f = Math.min(u, .9999) * (w.p.length - 1), i = Math.floor(f), t = f - i; return [w.p[i][0] + (w.p[i + 1][0] - w.p[i][0]) * t, w.p[i][1] + (w.p[i + 1][1] - w.p[i][1]) * t]; }; for (let i = 0; i < n; i++) { const a = at((i + .25) / n), b = at((i + .75) / n), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / l * .07, z = (b[0] - a[0]) / l * .07; poly([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], L); } }
  for (const x of NX) { const arm = armeVon(x); for (let i = -3; i <= 3; i++) for (const c of arm) { const [a, b] = SEITE[c], X = x + a * 2.95 + (a ? 0 : i * .66), Z = RZ + b * 2.95 + (b ? 0 : i * .66); rect(X - (a ? .42 : .19), Z - (a ? .19 : .42), X + (a ? .42 : .19), Z + (a ? .19 : .42), L); } oval(x, RZ, 2.05, 2.05, 0x4d5564); oval(x, RZ, 1.9, 1.9, 0x6b7586); }
} else {
  // Gehwege, Straßen
  rect(-EX, RZ - K, EX, RZ + K, S); for (const x of NX) rect(x - K, -EZ, x + K, EZ, S);
  rect(-EX, RZ - HALF, EX, RZ + HALF, R); for (const x of NX) rect(x - HALF, -EZ, x + HALF, EZ, R);
  const dash = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(l / 1.7)), ux = (x1 - x0) / n, uz = (z1 - z0) / n; for (let i = 0; i < n; i++) { const x = x0 + ux * (i + .25), z = z0 + uz * (i + .25); ux ? rect(x, z - .07, x + ux * .5, z + .07, L) : rect(x - .07, z, x + .07, z + uz * .5, L); } };
  const xs = [-EX, ...[...NX, RAILX].sort((a, b) => a - b), EX];
  for (let i = 0; i < xs.length - 1; i++) dash(xs[i] + (i ? STOP + .2 : 0), RZ, xs[i + 1] - (i < xs.length - 2 ? STOP + .2 : 0), RZ);
  for (const x of NX) {
    const J = [RZ]; dash(x, -EZ, x, RZ - STOP - .2); dash(x, RZ + STOP + .2, x, EZ);
    for (const RZ of J) {
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {        // Zebrastreifen
      rect(x + i * .66 - .19, RZ + s * 2.95 - .42, x + i * .66 + .19, RZ + s * 2.95 + .42, L);
      rect(x + s * 2.95 - .42, RZ + i * .66 - .19, x + s * 2.95 + .42, RZ + i * .66 + .19, L);
    }
    oval(x, RZ, 2.05, 2.05, 0x4d5564); oval(x, RZ, 1.9, 1.9, 0x6b7586); }
  }
}
  rect(14, -1.5, 16.8, RZ - HALF, 0x5d6675); rect(-8.7, 8, -7.3, 13.2, 0x5d6675); rect(-18.7, 8.3, -17.6, 13.2, 0x5d6675); rect(-17.6, 11, -8.7, 13, 0xd6cab6); rect(-17.6, 8.6, -8.7, 10.6, 0xd6cab6);
  if (HAF) { rect(17, 12, 19, 21.6, 0xe3d8c6); } else rect(11.9, 12.7, 18.6, 18.6, 0xeadfcd);
  for (const [a, b, z0, z1] of [[17.05, 19.1, 10.8, 19.6], [26.95, 24.9, -10.8, -19.6]]) { rect(Math.min(a, b), Math.min(z0, z1), Math.max(a, b), Math.max(z0, z1), 0x7a8494); rect(Math.min(a, a + (b - a) * .07), Math.min(z0, z1), Math.max(a, a + (b - a) * .07), Math.max(z0, z1), 0xffc531); }                      // Lieferbuchten
  for (const [x, z] of [[-1.5, 13.2], [-1.5, -11.2], [25.6, 12]]) { if (HAF && z < 0) continue; rect(x - 1, z - 3, x + .95, z + 2.6, 0x7a8494); rect(x + .82, z - 1.6, x + .95, z + 1.6, 0xf7f3ea); rect(x - .8, z - 1.7, x + .95, z - 1.58, 0xf7f3ea); rect(x - .8, z + 1.58, x + .95, z + 1.7, 0xf7f3ea); }
  rect(-25.95, 9.6, -23.9, 18.4, 0x7a8494); rect(-25.95, 9.6, -25.8, 18.4, 0xffc531);
  // Schotter, Schwellen, Schienen
  const strip = (o0, o1, col) => { for (let i = 0; i < 160; i += 2) { const a = RAIL[i], b = RAIL[i + 2], q = (p, i, o) => { const n = RAIL[Math.min(i + 1, 160)], m = RAIL[Math.max(i - 1, 0)], dx = n[0] - m[0], dz = n[1] - m[1], l = Math.hypot(dx, dz); return [p[0] - dz / l * o, p[1] + dx / l * o]; }; poly([q(a, i, o0), q(a, i, o1), q(b, i + 2, o1), q(b, i + 2, o0)].reverse(), col); } };
if (!HAF) {
  strip(1.35, -1.35, 0xc3b49f);
  for (let s = .4; s < RL; s += .72) { const p = onRail(s, {}); const a = (u, v) => [p.x + p.dx * u - p.dz * v, p.z + p.dz * u + p.dx * v]; poly([a(-.16, 1.05), a(-.16, -1.05), a(.16, -1.05), a(.16, 1.05)].reverse(), 0x8a5f41); }
  rect(RAILX - 1.5, RZ - HALF, RAILX + 1.5, RZ + HALF, 0xa9805c); for (let i = 0; i < 7; i++) rect(RAILX - 1.5, RZ - HALF + i * .7, RAILX + 1.5, RZ - HALF + i * .7 + .07, 0x8a6446);
  strip(.72, .56, 0xe8eef3); strip(-.56, -.72, 0xe8eef3);
} else {
  const Q = 0xb7b1a6, WA = 0x44c5d8, WB = 0x9be8ea;                      // Kanal, Klappbrücke, Hafenbecken
  rect(6.5, -EZ - 1, 10.6, RZ - 3.4, Q); rect(6.9, -EZ - 1, 10.2, RZ - 3.4, WA); poly([[6.5, RZ + 3.4], [6.5, 10], [12, 13], [18.6, 10], [18.6, 7.4], [15, 5.8], [10.6, RZ + 3.4]], Q); poly([[6.9, RZ + 3.4], [6.9, 10], [9, 14], [18.2, 14], [18.2, 7.8], [14.8, 6.2], [10.2, RZ + 3.4]], WA);
  oval(12.2, 13.6, 5.6, 5, WA, 30); rect(11.3, 12, 17.05, 21.6, 0xb7b1a6); rect(11.6, 12.3, 17.05, 21.3, 0xe3d8c6); for (const [x, z] of [[8, -17], [9.2, -13], [8.1, -4], [9.4, 7.5], [13.5, 9.2], [16.4, 11], [10.2, 18.6], [14.6, 19.4], [17, 17]]) oval(x, z, .9, .12, WB, 10);
  rect(6.7, RZ - 3.4, 10.4, RZ + 3.4, 0xe8442e); rect(6.9, RZ - 3.4, 10.2, RZ + 3.4, 0xb98a55); rect(6.9, RZ - HALF, 10.2, RZ + HALF, R); rect(8.48, RZ - 3.4, 8.62, RZ + 3.4, 0x39424e);
}
}
const ground = new T.BufferGeometry(), gz = new Float32Array(gp.length / 3);
{ const N = gz.length / 3, P = gp.slice(), C = gc.slice(), U = gu.slice(); for (let i = 0; i < N; i++) { const k = N - 1 - i; for (let v = 0; v < 3; v++) { const a = i * 3 + v, b = k * 3 + v; for (let q = 0; q < 3; q++) gp[a * 3 + q] = P[b * 3 + q]; for (let q = 0; q < 4; q++) gc[a * 4 + q] = C[b * 4 + q]; gu[a * 2] = U[b * 2]; gu[a * 2 + 1] = U[b * 2 + 1]; gz[a] = (k + 1) / N; } } }
ground.setAttribute('tief', new T.Float32BufferAttribute(gz, 1));
ground.setAttribute('position', new T.Float32BufferAttribute(gp, 3));
ground.setAttribute('paint', new T.Float32BufferAttribute(gc, 4));
ground.setAttribute('uv', new T.Float32BufferAttribute(gu, 2));

/* ---------- Häuser, Bäume, Deko (alles in einem Mesh) ---------- */
const B = new Build(true), PK = HAF ? 0xff8a1f : 0x3f7fb5;
const GLASS = [0x7cc4e8, 0x8ad0f0, 0x6db6de, 0xffe08a];
const glass = () => GLASS[Math.floor(rnd() * 3.35)];
const tree = (x, z, s = 1, kind = rnd() > .35, y = 0) => {
  if (HAF) { if (!kind) { B.cyl(0x8b5e3c, x, y, z, .12 * s, .5 * s); B.add(G.ball, 0x3f7d4a, x, y + 2.1 * s, z, .5 * s, 1.9 * s, .5 * s); } else { B.cyl(0x9a6b45, x, y, z, .13 * s, 1.5 * s); B.add(G.ball, 0x7f9a4a, x, y + 2 * s, z, 1.15 * s, .62 * s, 1.15 * s); B.add(G.ball, 0x92ab58, x + .3 * s, y + 2.35 * s, z + .1 * s, .75 * s, .45 * s, .75 * s); } return; }
  if (BER) { B.cyl(0x7a5236, x, y, z, .15 * s, .6 * s); for (const [h, w, q] of [[1.15, 1.02, 1.4], [2, .8, 1.25], [2.75, .55, 1.1]]) { B.add(G.cone, 0x2c7a5a, x, y + h * s, z, w * s, q * s, w * s); B.add(G.cone, 0xffffff, x, y + (h + q * .2) * s, z, w * .72 * s, q * .68 * s, w * .72 * s); } return; }
  B.cyl(0x8b5e3c, x, 0, z, .16 * s, .9 * s);
  if (kind) { const c = [0x4fae4a, 0x63bd4f, 0x3f9e52][Math.floor(rnd() * 3)]; B.add(G.ball, c, x, 1.6 * s, z, 1 * s, .95 * s, 1 * s); B.add(G.ball, c + 0x0c0c08, x + .35 * s, 2.25 * s, z + .15 * s, .65 * s, .62 * s, .65 * s); }
  else { B.add(G.cone, 0x2f8f5b, x, 1.4 * s, z, .95 * s, 1.5 * s, .95 * s); B.add(G.cone, 0x37a066, x, 2.2 * s, z, .7 * s, 1.3 * s, .7 * s); }
};
const stapel = [0xe8442e, 0x3f9bf0, 0x46c07a, 0xffb81f, 0xb27be0, 0xff8a5c], kiste = (x, y, z, c, ry = 0) => { B.rbox(stapel[c % 6], x, y, z, 2.5, 1.15, 1.15, .05, { ry }); for (let i = -2; i < 3; i++) B.box(0xffffff, x + (ry ? .59 : i * .46), y + .12, z + (ry ? i * .46 : .59), .05, .9, .05, { noShadow: 1 }); };
const bush = (x, z, s = .5, c = 0x5cb84d) => B.add(G.ball, c, x, s * .6, z, s, s * .8, s);
/* ---------- Hafenstadt: Berge, Tunnel, weiße Häuser am Hang ---------- */
const ruf = (x, z) => Math.sin(x * .31 + 1.3) * Math.cos(z * .27) + .5 * Math.sin(x * .73 - z * .51 + 2) + .3 * Math.cos(x * 1.3 + z * .9);
const EBEN = [[41.5, -17.5, 5.6, 4.4], [-1.5, -28.6, 5, 4.4], [16, -26.4, 4.2, 4.4]];            // Plateaus für fertige Bauwerke
const berg = (x, z) => {                                    // Höhe der Berge im Norden und Osten
  const t = Math.max(-21.4 - z, x - 33.6); if (t <= 0) return 0;
  let h = 1.6 + Math.min(t, 7) * .62 + Math.max(0, t - 7) * .5 + ruf(x, z) * Math.min(1.7, t * .3); const u = Math.max(h, .5) / 2.1, f = Math.floor(u), q = clamp((u - f - .45) / .55, 0, 1); h = 2.1 * (f + q * q * (3 - 2 * q)) + .25;
  for (const [a, b, y, w] of EBEN) { const d = Math.hypot(x - a, z - b), k = clamp((d - w) / 2.6, 0, 1); h = y + (h - y) * k; } return h;
};
const huegel = [[-38, -5, 5.4, 14, 3.6], [-21, 25.4, 5.2, 4.6, 3.4], [-5, 25, 4.8, 4.2, 3.2], [22, 25.6, 5.2, 4.6, 3.4]];
const kuppe = (x, z) => { let h = 0; for (const [a, b, rx, rz, y] of huegel) { const d = ((x - a) / rx) ** 4 + ((z - b) / rz) ** 4; if (d < 1) h = Math.max(h, y * Math.min(1, (1 - d) * 2.2) * (1 + .12 * ruf(x * 2, z * 2))); } return h; };
const land = (x0, x1, z0, z1, c, f) => {
  const V3 = T.Vector3, a = new V3(), b = new V3(), hell = [0x86ab4d, 0x93b554, 0xa3bd5d], fels = [0xe3bd84, 0xd6aa70, 0xecca97], H1 = (i, k) => { const x = x0 + i * c, z = z0 + k * c, s = .2 * c; return new V3(x + Math.sin(i * 7.1 + k * 3.7) * s * (i && k ? 1 : 0), f(x, z), z + Math.cos(i * 2.9 + k * 5.3) * s * (i && k ? 1 : 0)); };
  const nx = Math.round((x1 - x0) / c), nz = Math.round((z1 - z0) / c);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const p = [H1(i, k), H1(i, k + 1), H1(i + 1, k + 1), H1(i + 1, k)]; if (Math.max(p[0].y, p[1].y, p[2].y, p[3].y) < .1) continue;
    for (const t of [[0, 1, 2], [0, 2, 3]]) { const [u, v, w] = t.map(j => p[j]); a.subVectors(v, u).cross(b.subVectors(w, u)).normalize(); const m = (u.y + v.y + w.y) / 3, col = rgb(a.y > .76 ? hell[Math.floor((ruf(u.x * .45, u.z * .45) + 1.8) * .85 + 9) % 3] : fels[Math.floor(m / 1.4) % 3]); a.y += .85; a.normalize();
      for (const q of [u, v, w]) { B.p.push(q.x, q.y - (q.y < .1 ? .1 : 0), q.z); B.n.push(a.x, a.y, a.z); B.c.push(col[0], col[1], col[2], 0); } } }
};
const portal = (x, z, w, h, blick) => {                    // Tunnelmund; blick: Richtung, in die er schaut
  const quer = blick === 'W' || blick === 'O', st = 0xdcc399, d = 2.2, o = blick === 'W' ? 1 : blick === 'O' ? -1 : 0, q = blick === 'S' ? -1 : blick === 'N' ? 1 : 0;
  B.rbox(BER ? 0x9aa5b6 : st, x + o * d / 2, 0, z + q * d / 2, quer ? d : w, h, quer ? w : d, .25); B.rbox(BER ? 0xffffff : 0x93b554, x + o * d / 2, h - .1, z + q * d / 2, quer ? d + .5 : w + .5, .45, quer ? w + .5 : d + .5, .15);
  const r = w * .36, D = 0x3a3540; if (blick === 'S') { B.winS(D, x, (h - r) / 2, z, r * 2, h - r); B.add(G.cyl, D, x, h - r, z + .02, r, .04, r * .8, { rx: Math.PI / 2, noShadow: 1 }); } if (blick === 'W') { B.winW(D, x, (h - r) / 2, z, r * 2, h - r); B.add(G.cyl, D, x - .02, h - r, z, r, .04, r * .8, { ry: Math.PI / 2, rx: Math.PI / 2, noShadow: 1 }); }
};
const kuppel = (x, y, z, r) => { B.cyl(0xffffff, x, y, z, r * 1.08, .3); B.add(G.puff, 0x2f7fd1, x, y + .3, z, r, r * .95, r); B.box(0xffffff, x, y + .3 + r * .9, z, .09, .6, .09); B.box(0xffffff, x, y + .6 + r * .9, z, .34, .09, .09); };
const wuerfel = (x, y, z, w, d, h, art = 0) => {           // weißes Haus mit flachem Dach
  const W = [0xffffff, 0xfff6e6, 0xffe9d2][Math.floor(rnd() * 3)], BL = rnd() > .25 ? 0x2f7fd1 : 0x2aa39a;
  B.rbox(W, x, y, z, w, h, d, .1); if (art === 1) kuppel(x, y + h, z, Math.min(w, d) * .38); else if (art === 2) { B.rbox(W, x + w * .15, y + h - .1, z - d * .12, w * .62, 1.25, d * .66, .1); B.winS(BL, x + w * .15, y + h + .55, z + d * .21, .4, .5); } else { for (const q of [-1, 1]) { B.box(W, x + q * (w / 2 - .08), y + h - .05, z, .16, .3, d); B.box(W, x, y + h - .05, z + q * (d / 2 - .08), w, .3, .16); } }
  B.winS(BL, x - w * .22, y + .62, z + d / 2, .56, 1.2); B.winS(BL, x + w * .22, y + h * .56, z + d / 2, .6, .62); B.winS(0x9bd8f3, x + w * .22, y + h * .56, z + d / 2 + .02, .4, .42);
  for (const q of d > 2.2 ? [-.24, .24] : [0]) { B.winW(BL, x - w / 2, y + h * .56, z + q * d, .6, .62); B.winW(0x9bd8f3, x - w / 2 - .02, y + h * .56, z + q * d, .4, .42); }
};
if (HAF) {
  B.hoch = true;
  land(-46, 62, -53, -21, 2, berg); land(24, 62, -21, 29, 2, berg); land(-44, -32.9, -19, 9.2, .95, kuppe); for (const [x] of huegel.slice(1)) land(x - 6, x + 6, 20.6, 31, .95, kuppe);
  const am = (x, z, w, d) => { const q = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => berg(x + a * w / 2, z + b * d / 2)); return [Math.min(...q), Math.max(...q)]; };
  let n = 0; for (let z = -33.6; z < -22; z += 2.75) for (let x = -19 + (n % 2); x < -7.6; x += 2.9) { n++; const w = 1.9 + rnd() * .7, d = 1.8 + rnd() * .6, X = x + rnd() * .5, Z = z + rnd() * .5; if (Math.abs(X + 15) < 4.2 && Z > -25) continue; const [lo, hi] = am(X, Z, w, d), y = Math.max(lo - .3, 0); wuerfel(X, y, Z, w, d, hi - y + 1.5 + rnd() * .7, n % 9 === 4 ? 1 : n % 4 === 1 ? 2 : 0); }
  for (const [x, z, a] of [[-31.5, -24.6, 0], [-28, -26.4, 2], [-25.8, -29.5, 1], [38, -6, 0], [39, -10.5, 1], [40, 7, 2], [38.4, 11, 0]]) { const [lo, hi] = am(x, z, 2.4, 2.2), y = Math.max(lo - .3, 0); wuerfel(x, y, z, 2.4, 2.2, hi - y + 1.7, a); }
  for (let i = 0; i < 46; i++) { const x = -40 + rnd() * 84, z = rnd() > .35 ? -23 - rnd() * 20 : -10 + rnd() * 28, X = z > -20 ? 36 + rnd() * 9 : x, y = berg(X, z); if (y < .6 || X > -20 && X < -6 && z > -35 || EBEN.some(e => Math.hypot(X - e[0], z - e[1]) < e[3] + .8) || Math.abs(berg(X + .8, z) - y) > .7) continue; tree(X, z, .7 + rnd() * .5, rnd() > .55, y - .1); }
  for (const x of [-15, 22]) portal(x, -21.1, 6.6, 4.7, 'S'); for (const x of NX) portal(x, 21.1, 6.6, 4.2, 'N'); portal(RAILX, -21.4, 6.2, 6.4, 'S'); portal(33.2, -.6, 6.6, 4.7, 'W'); portal(-33.2, -13.4, 6.6, 4.2, 'O');
  // Windmühle auf dem Kap, Kapelle, Leuchtfeuer
  { const x = -38, z = -4.6, y = 3.4; B.cyl(0xffffff, x, y, z, 1.25, 2.9); B.add(G.cone, 0xb5764a, x, y + 3.5, z, 1.5, 1.3, 1.5); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, c = Math.cos(a), q = Math.sin(a); B.box(0x8b5e3c, x - .3 + c * 1.1, y + 2.5 + q * 1.1 - .04, z + 1.45, 2.2, .08, .08, { rz: a }); B.box(0xfff6e0, x - .3 + c * 1.45, y + 2.5 + q * 1.45 - .28, z + 1.5, 1.3, .56, .04, { rz: a }); } B.winS(0x2f7fd1, x, y + .6, z + 1.25, .6, 1.2); }
  { const x = -4.6, z = 25.2, y = 3; B.rbox(0xffffff, x, y, z, 2.6, 1.9, 2.2, .1); kuppel(x, y + 1.9, z, .95); B.box(0xffffff, x - 1.5, y, z + .5, .7, 3, .7); B.add(G.cone, 0x2f7fd1, x - 1.5, y + 3.3, z + .5, .5, .7, .5); B.winS(0x2f7fd1, x, y + .7, z + 1.1, .7, 1.3); B.winW(0x9bd8f3, x - 1.3, y + 1, z - .4, .5, .7); }
  for (const [x, z] of [[-23.6, 25], [-18.6, 26.2], [19.8, 26], [24.4, 25], [-8, 24.6], [-1.6, 25.6], [-37, -11], [-38.6, -9], [-37.4, .6]]) tree(x, z, .8, rnd() > .5, kuppe(x, z) - .15);
  B.hoch = false;
}
const house = (x, z, w, d, h, wall, roof, along = true) => {
  B.rbox(wall, x, 0, z, w, h, d, .08);
  const rh = Math.min(w, d) * .5, ow = w + .5, od = d + .5;
  along ? B.add(G.roof, roof, x, h - .04, z, ow, rh, od) : B.add(G.roof, roof, x, h - .04, z, od, rh, ow, { ry: Math.PI / 2 });
  B.box(0xb5533c, x - w * .28, h, z - d * .1, .38, rh + .35, .38);
  B.winS(0x8a4f35, x - w * .22, .62, z + d / 2, .62, 1.24);
  B.winS(0xffffff, x + w * .2, h * .5, z + d / 2, .92, .92); B.winS(glass(), x + w * .2, h * .5, z + d / 2 + .02, .7, .7);
  for (const s of [-.22, .22]) { B.winE(0xffffff, x + w / 2, h * .5, z + d * s, .82, .92); B.winE(glass(), x + w / 2 + .02, h * .5, z + d * s, .6, .7); }
};
const tower = (x, z, w, d, fl, col, top) => {
  const fh = 1.25, h = fl * fh + .5;
  B.rbox(col, x, 0, z, w, h, d, .14); B.rbox(top, x, h - .1, z, w + .24, .34, d + .24, .1);
  B.box(0xdfe6ea, x - w * .15, h + .2, z, w * .35, .5, d * .3); bush(x + w * .25, z, .01);
  B.add(G.ball, 0x5cb84d, x + w * .28, h + .5, z - d * .2, .5, .45, .5);
  const nx = Math.max(2, Math.round(w / 1.05)), nz = Math.max(2, Math.round(d / 1.05));
  for (let f = 0; f < fl; f++) {
    const y = .95 + f * fh;
    for (let i = 0; i < nx; i++) B.winS(f ? glass() : 0x4e86a8, x + (i + .5) / nx * w * .92 - w * .46, y, z + d / 2, .62, f ? .74 : 1);
    for (let i = 0; i < nz; i++) B.winE(f ? glass() : 0x4e86a8, x + w / 2, y, z + (i + .5) / nz * d * .92 - d * .46, .62, f ? .74 : 1);
  }
};
const shop = (x, z, w, d, col, a1) => {
  B.rbox(col, x, 0, z, w, 2.3, d, .1); B.rbox(0xffffff, x, 2.2, z, w + .2, .25, d + .2, .08);
  B.winS(0x8ad0f0, x, .85, z + d / 2, w * .84, 1);
  const n = Math.round(w / .5); for (let i = 0; i < n; i++) B.box(i % 2 ? 0xffffff : a1, x - w / 2 + (i + .5) * w / n, 1.5, z + d / 2 + .38, w / n, .09, .95, { rx: .42 });
};
if (STA) {
// N1 Wohnviertel
house(-30, -4.4, 3, 2.8, 2, 0xfff1d6, 0xe2604a); house(-26.4, -5, 2.6, 2.8, 2.2, 0xcfe8f5, 0x3f7fb5, false);
house(-30.2, -10, 3, 2.8, 2.1, 0xffd9c4, 0x9a5bb0, false); house(-26.4, -11, 2.8, 2.8, 2, 0xe6f3cf, 0xe58a35);
house(-29.6, -15.6, 3.2, 2.8, 2.2, 0xfff1d6, 0x4b9a6a);
[[-32, -7], [-28.2, -7.6], [-25, -8], [-31.8, -13], [-28, -13], [-25.6, -15.4], [-25.4, -18], [-28.6, -18.6], [-32, -18], [-32, -2.8], [-28.2, -3]].forEach(p => tree(p[0], p[1], .8 + rnd() * .35));
// N2 Innenstadt
tower(-16.4, -13.6, 3.4, 3.4, 5, 0xf6b26b, 0xffffff); tower(-12.3, -14.4, 3.2, 3, 7, 0x7fb7e6, 0xffffff); tower(-9.2 + .3, -13.4, 2.4, 3, 4, 0xf28f8f, 0xfff1d6);
tower(-16.6, -8.6, 3, 2.8, 3, 0x9ad0a8, 0xffffff); tower(-12.4, -9, 3.2, 2.8, 4, 0xfbe08c, 0xf28f8f);
shop(-16, -3.8, 3.6, 2.6, 0xfff1d6, 0xe8442e); shop(-11.4, -3.8, 4, 2.6, 0xf9c9d4, 0x2f9bcf);
[[-8.4, -9], [-8.3, -6.6], [-13.8, -6.3], [-8.4, -3], [-18, -6.2]].forEach(p => tree(p[0], p[1], .75, true));
} else if (HAF) {
const giebel = (x, z, w, h, col, n) => { B.rbox(col, x, 0, z, w, h, 3, .05); B.rbox(0xffffff, x, h - .1, z, w + .2, .2, 3.2, .06); B.add(G.roof, 0xd9713f, x, h, z, w + .4, .85, 3.5); for (let f = 0; f < n; f++) for (const q of [-.26, .26]) { B.winS(0xffffff, x + q * w, .95 + f * 1.25, z + 1.5, .62, .8); B.winS(f ? glass() : 0x5b3a25, x + q * w, .95 + f * 1.25, z + 1.52, .46, .62); } for (let f = 0; f < n; f++) for (const q of [-.7, .7]) { B.winW(0xffffff, x - w / 2, .95 + f * 1.25, z + q, .72, .82); B.winW(0x3f8f7f, x - w / 2 - .02, .95 + f * 1.25, z + q, .54, .64); } };
[[-9.6, 5, 0xf6c65b, 4], [-6.85, 6.2, 0xf08f6e, 5], [-4.1, 5, 0x8fd0c4, 4]].forEach(([x, h, c, n]) => giebel(x, -17.9, 2.6, h, c, n));
[[-30.4, -4.6, 2.8, 2.6, 2.1, 2], [-27, -5, 2.6, 2.8, 2.4, 0], [-28.8, -7.4, 2.4, 1.8, 2, 1], [-30.4, -18, 2.8, 2.8, 2.2, 0], [-26.8, -18.2, 2.8, 2.6, 2.5, 1], [-30.6, -12.8, 2.6, 2.4, 2.3, 0], [-26.6, -12.2, 2.6, 2.4, 2, 2], [-22, -15.4, 2.8, 2.6, 2.2, 0], [-18.4, -14.4, 2.4, 2.4, 2.6, 1], [-22.6, -4.8, 2.8, 2.4, 2.1, 2], [-26.4, -4.4, 2.4, 2.2, 2.2, 0], [-26, -9, 2.4, 2.2, 2.3, 1]].filter(a => abstand(a[0], a[1]) > 3.4 + a[2] * .6).forEach(a => wuerfel(a[0], 0, ...a.slice(1)));
[[-24.6, -11], [-25.6, -7.6], [-32.2, -2.6], [-28.6, -16.4], [-8.4, -7.2], [-17.4, -7.4], [-18.4, -10.4], [-24.4, -8.4], [-19.4, -5], [-26, 3.6], [-26, -.4], [-24.4, -18.6], [-19, -18.4], ...[-16, -13.2, -10.4].flatMap(x => [[x, -13.4], [x + .4, -10.6]])].filter(p => abstand(p[0], p[1]) > 4.1).forEach(p => tree(p[0], p[1], .75 + rnd() * .3));
B.cyl(0xf7f3ea, -21.5, 0, -9.6, 1.1, .5); B.cyl(0x7fdde0, -21.5, .42, -9.6, .92, .12); B.cyl(0xf7f3ea, -21.5, .4, -9.6, .2, 1.1); B.add(G.ball, 0xffffff, -21.5, 1.6, -9.6, .3, .2, .3);   // Brunnen
shop(-16.4, -5.2, 3.8, 2.6, 0xffffff, 0x2f7fd1); shop(-11.8, -5.2, 3.8, 2.6, 0xcfe8f5, 0xffb81f);                                       // Fischmarkt
B.hoch = false; for (const [x, c] of [[-16.4, 0xff8a5c], [-11.8, 0x7f9fc4]]) { B.add(G.puff, c, x, 3.1, -5.2, 1.1, .55, .35); B.add(G.cone, c, x - 1.25, 3.1, -5.2, .5, .7, .2, { rz: -Math.PI / 2 }); B.add(G.ball, 0xffffff, x + .65, 3.25, -4.9, .13, .13, .08); }
}
// N3 Bahnhof: Fassade mit großer Uhr zur Straße, offener Bahnsteig daneben
B.rbox(0xc9c3bb, 6.05, 0, -7.6, 1.9, .42, 12, .06); B.box(0xffd34d, 6.85, .42, -7.6, .14, .03, 12);
if (!HAF) {
{ const x = 1.5, z = -6.4, f = z + 2.2, BR = BER ? 0xa8683c : 0xd96f4d, CR = 0xfff1d6, ROOF = BER ? 0xffffff : 0x3f6f9f, WIN = 0x8ad0f0;
  B.rbox(BR, x, 0, z, 6.4, 2.9, 4.4, .08); B.rbox(CR, x, 0, z, 6.6, .4, 4.6, .06); B.rbox(CR, x, 2.75, z, 6.7, .28, 4.7, .06); B.add(G.roof, ROOF, x, 3, z, 6.9, 1.5, 4.9);
  B.rbox(BR, x, 0, z + .2, 3, 5, 4.6, .08); B.rbox(CR, x, 4.9, z + .2, 3.3, .26, 4.9, .06); B.add(G.roof, ROOF, x, 5.12, z + .2, 5.3, 1.5, 3.7, { ry: Math.PI / 2 });
  for (const q of [-1.42, 1.42]) B.box(CR, x + q, .4, f + .32, .2, 4.5, .12);
  const arch = (ax, w, h, col, d) => { B.winS(col, ax, h / 2 + .1, d, w, h); B.add(G.cyl, col, ax, h + .1, d + .03, w / 2, .03, w / 2, { rx: Math.PI / 2, noShadow: 1 }); };
  arch(x, 1.9, 1.5, CR, f + .32); arch(x, 1.55, 1.5, 0x4a5f78, f + .36); B.box(CR, x, .1, f + .42, .08, 1.5, .04, { noShadow: 1 });
  for (const q of [-2.35, 2.35]) { arch(x + q, 1.15, 1.35, CR, f + .02); arch(x + q, .88, 1.35, WIN, f + .06); }
  B.add(G.cyl, CR, x, 4.05, f + .38, .92, .1, .92, { rx: Math.PI / 2, noShadow: 1 }); B.add(G.cyl, 0xffffff, x, 4.05, f + .42, .76, .1, .76, { rx: Math.PI / 2, noShadow: 1 });
  B.box(0x17324d, x, 4.02, f + .5, .11, .6, .04, { noShadow: 1 }); B.box(0x17324d, x + .2, 3.98, f + .5, .44, .11, .04, { noShadow: 1 });
  for (const q of [-1.3, 1.3]) { B.winE(CR, x + 3.2, 1.55, z + q, 1, 1.5); B.winE(WIN, x + 3.22, 1.55, z + q, .76, 1.26); } B.winE(CR, x + 3.2, 1.15, z, 1.15, 2.1); B.winE(0x4a5f78, x + 3.22, 1.05, z, .9, 1.9);
  B.rbox(CR, x, 0, f + .75, 2.8, .16, .9, .04);
  if (!BER) for (const q of [-2.6, 2.7]) for (const k of [0, .6]) bush(x + q + k, -2.7, .36, k ? 0xffc531 : 0xf27fa0);
}
} else {
{ const x = 1.6, z = -6.4, f = z + 2.2, BL = 0x2f7fd1, W = 0xffffff;                                                                       // Fähranleger: rund und blau-weiß wie ein Schiff
  B.rbox(W, x, 0, z, 6.2, 2.2, 4.4, .5); B.rbox(BL, x, 1.95, z, 6.5, .35, 4.7, .16); B.rbox(W, x - .4, 2.2, z, 4.2, 1.7, 3.2, .4); B.rbox(BL, x - .4, 3.8, z, 4.5, .3, 3.5, .14); B.box(0x7cc4e8, x - .4, 2.65, z, 3.7, .75, 3.24);
  for (const q of [-2.2, -1, 1, 2.2]) { B.add(G.cyl, BL, x + q, 1.1, f + .02, .46, .08, .46, { rx: Math.PI / 2, noShadow: 1 }); B.add(G.cyl, 0x8ad0f0, x + q, 1.1, f + .05, .34, .08, .34, { rx: Math.PI / 2, noShadow: 1 }); } B.winS(0x4a5f78, x, .85, f + .02, 1, 1.6);
  for (const z2 of [z - 1.2, z, z + 1.2]) B.winW(0x8ad0f0, x - 3.1, 1.1, z2, .8, .9); B.cyl(0xe8442e, x + .7, 4, z - .5, .5, 1.6); B.cyl(0xffffff, x + .7, 4.7, z - .5, .52, .4); B.cyl(0x8b5e3c, x - 1.8, 4, z, .06, 2.4); B.box(0xe8442e, x - 1.35, 5.8, z, .85, .5, .05); }
}
for (const z of [-3, -8.6, -13]) { B.cyl(0x17324d, 5.45, .4, z, .06, 2.1); B.add(G.ball, 0xfff3c0, 5.45, 2.55, z, .2, .2, .2); }                        // Bahnsteiglampen
for (const z of [-4.6, -11]) { B.box(0xa9743f, 5.5, .72, z, .5, .1, 1.5); for (const q of [-.55, .55]) B.box(0x4d5564, 5.5, .42, z + q, .4, .3, .1); }     // Bänke
tree(.6, -14, .9); tree(3.4, -14.4, .8); tree(1.4, -17.6, .9);
// Tunnelberg
if (STA) {
B.add(G.puff, 0x69b552, 8.5, .4, -19.2, 6.2, 5.4, 4.2); B.add(G.puff, 0x74c25a, 12.6, .2, -18.4, 3.6, 3.4, 2.8); B.add(G.puff, 0x7dca61, 4.6, .1, -18.8, 3, 2.7, 2.4);
B.rbox(0xb7ab9c, 8.5, 0, -15.5, 4.2, 3.9, 1.2, .15); B.rbox(0xd2c7b7, 8.5, 3.8, -15.4, 4.6, .4, 1.5, .12);
B.winS(0x2b2f3a, 8.5, 1.25, -14.88, 2.5, 2.5); B.add(G.cyl, 0x2b2f3a, 8.5, 2.5, -14.9, 1.25, .05, .9, { rx: Math.PI / 2, noShadow: 1 });
tree(12.4, -17.2, .8, false); tree(5, -16.6, .7, false);
}
// N4 Bauernhof
if (!HAF) {
B.rbox(0xa86b3c, 14, 0, -13, 4.4, 2.8, 3, .06); for (let i = 0; i < 9; i++) B.box(0x8a5530, 12.05 + i * .49, 0, -11.49, .07, 2.75, .05, { noShadow: 1 });
B.add(G.roof, BER ? 0xffffff : 0x2f8f5b, 14, 2.75, -13, 5, 1.6, 3.7); B.winS(0x4a2f1f, 14, 1.05, -11.44, 2.3, 2.1);
for (let i = 0; i < 4; i++) { B.box(0xf2d3a0, 11.9, i * .3, -10.2, 1.9, .22, 1.1, { ry: i % 2 ? .04 : -.04 }); }             // Bretterstapel
if (!BER) B.add(G.cone, 0xf0cf8e, 17.2, .45, -10.8, 1, .9, 1);                                                                      // Sägespäne
if (BER) { B.add(G.cyl, 0x8a5530, 17.2, 1.5, -13, 1.5, .5, 1.5, { rz: Math.PI / 2 }); B.add(G.cyl, 0xbfe9f7, 17.2, 1.5, -13, 1.2, .54, 1.2, { rz: Math.PI / 2 }); for (let i = 0; i < 4; i++) B.add(G.box, 0xa9743f, 17.2, 1.5, -13, .56, 3, .2, { rx: i * Math.PI / 4 }); } else B.cyl(0xc98f56, 17.7, 0, -13.6, .85, 3.4); if (!BER) B.add(G.cone, 0x2f8f5b, 17.7, 3.9, -13.6, 1.1, 1, 1.1);
} else {
B.rbox(0xe9eef2, 14, 0, -13, 5, 2.8, 3, .06); for (let i = 0; i < 10; i++) B.box(i % 2 ? 0x2f7fd1 : 0xffffff, 11.75 + i * .5, 2.3, -11.4, .5, .5, .1); B.rbox(0x2f7fd1, 14, 2.75, -13, 5.3, .35, 3.3, .1); B.winS(0x4a5f78, 14, 1.05, -11.46, 2.5, 2.1);
kiste(17.6, 0, -13.4, 0, 1.5708); kiste(17.6, 1.16, -13.4, 3, 1.5708); kiste(12.2, 0, -9.6, 2); kiste(12.2, 1.16, -9.6, 5); kiste(12.2, 0, -3.6, 1);
if (0) B.box(0x6fcdf0, 13.2, -4.6, 21.05, 10.8, 4.6, .12, { noShadow: 1 }); if (0) for (let i = 0; i < 9; i++) B.box(0xc9f0fb, 8.6 + i * 1.15, -4.4 + (i % 3) * .5, 21.12, .16, 3.4, .05, { noShadow: 1 });      // Wasserfall am Inselrand
}
for (const x of [10.7, 17.7]) { B.box(PK, x, 0, -7.75, .3, 5.2, .3); B.box(PK, x, 0, -7.75, .5, .25, 1.8); }   // Kran am Gleis, schmal, damit man den Zug sieht
B.box(PK, 12.8, 5.2, -7.75, 10.4, .3, .34);
if (!HAF) for (const [y, o] of [[.25, -.55], [.25, 0], [.25, .55], [.7, -.27], [.7, .27]]) B.add(G.cyl, 0xa9743f, 12.2 + o, y, -3.7, .26, 2.6, .26, { rx: Math.PI / 2 });
for (const [x, z] of BER ? [] : [[18, -17], [16.6, -18.6], ...(HAF ? [[13, -18.4]] : [])]) tree(x, z, .85);
// N5 Feuerwache
if (!HAF) {
B.rbox(0xe8442e, 28.4, 0, -8, 6.4, 3.2, 4.4, .12); B.rbox(0xffffff, 28.4, 3.1, -8, 6.7, .35, 4.7, .1);
for (const x of [26.4, 28.6]) { B.winS(0xffffff, x, 1.2, -5.8, 1.9, 2.4); for (let i = 0; i < 4; i++) B.winS(i === 2 ? 0x8ad0f0 : 0xc9d3da, x, .35 + i * .55, -5.77, 1.6, .46); }
B.winS(0x8ad0f0, 30.6, 1.5, -5.8, .9, 1); B.rbox(0xf4553d, 30.6, 0, -9.2, 1.8, 5, 1.8, .1); B.rbox(0xffffff, 30.6, 4.9, -9.2, 2.1, .3, 2.1, .08); B.cyl(0x2f9bff, 30.6, 5.2, -9.2, .35, .5);
B.winS(0x8ad0f0, 30.6, 4.1, -8.3, .9, .9); B.winE(0x8ad0f0, 31.5, 4.1, -9.2, .9, .9);
for (const [x, z] of [[32.3, -11.9], [32, -4]]) tree(x, z, .9); if (BER) { B.add(G.roof, 0xffffff, 28.4, 3.4, -8, 6.9, 1.3, 4.9); B.add(G.roof, 0xffffff, 30.6, 5.1, -9.2, 2.3, .9, 2.3); }
} else {
B.rbox(0xffffff, 28.8, 0, -8, 5.8, 2.9, 4.4, .12); B.add(G.cyl, 0xe8442e, 28.8, 2.75, -8, 1.35, 6.1, 2.35, { rz: Math.PI / 2 }); B.rbox(0xe8442e, 28.8, 0, -8, 6, .4, 4.6, .06);                                    // Feuerwache mit runden Toren
for (const x of [27.2, 30]) { B.winS(0xe8442e, x, .95, -5.8, 1.9, 1.7); B.add(G.cyl, 0xe8442e, x, 1.8, -5.79, .95, .06, .85, { rx: Math.PI / 2, noShadow: 1 }); for (let i = 0; i < 3; i++) B.winS(0xffd9d2, x, .4 + i * .5, -5.75, 1.5, .1); }
B.cyl(0xffffff, 26.4, 0, -9.6, 1, 4.4); B.cyl(0xe8442e, 26.4, 3.7, -9.6, 1.03, .5); B.add(G.cone, 0xe8442e, 26.4, 5, -9.6, 1.3, 1.2, 1.3); B.cyl(0x2f9bff, 26.4, 5.6, -9.6, .28, .4); for (const z of [-7, -8.6]) B.winW(0x8ad0f0, 25.9, 1.6, z, .7, .9);
for (const [x, z] of [[32, -4]]) tree(x, z, .9);
}
// S1 Naturkundemuseum
if (STA) {
{ const x = -28.7, z = 8.3, f = z + 1.7, ST = 0xf3ead6, TR = 0xd9c9a4, RO = 0x4b9a8a;
  B.rbox(ST, x, 0, z, 6, 2.9, 3.4, .06); B.rbox(TR, x, 2.8, z, 6.4, .3, 3.9, .06); B.add(G.roof, RO, x, 3.1, z, 4.2, 1.35, 6.6, { ry: Math.PI / 2 }); B.rbox(TR, x, 0, f + .4, 6.2, .22, 1.1, .04);
  for (let i = 0; i < 6; i++) { B.cyl(0xffffff, x - 2.5 + i, .2, f + .55, .17, 2.6); B.box(TR, x - 2.5 + i, .2, f + .55, .46, .16, .46); }
  B.box(TR, x, 2.8, f + .4, 6.4, .3, .9); B.winS(0x5b3a25, x, 1.05, f, 1.1, 1.9); for (const q of [-2, -1, 1, 2]) B.winS(0x8ad0f0, x + q, 1.45, f, .55, 1.2); }
} else if (HAF) {
wuerfel(-29, 0, 7.6, 3.6, 2.4, 2.1, 1); for (const z of [13.85, 16.55, 19.2]) for (const x of [-31, -27.3]) { B.cyl(0x8b5e3c, x, 0, z - .3, .12, .8); B.add(G.ball, 0xffffff, x, .82, z - .3, .15, .1, .15); }   // Bootshafen
B.box(0x8b5e3c, -26.4, 0, 8.6, .1, 1.5, .1); B.add(G.cyl, 0xe8442e, -26.4, 1.5, 8.7, .42, .12, .42, { rx: Math.PI / 2 }); B.add(G.cyl, 0xffffff, -26.4, 1.5, 8.74, .22, .12, .22, { rx: Math.PI / 2 });
}
for (const [x, z] of HAF ? [[-25, 5.9]] : [[-32.2, 5.8], [-25, 5.9], [-32, 19], [-26.2, 19.8]]) tree(x, z, .7);
if (!BER) for (const z of [10.6, 19.4]) for (const k of [0, .6, 1.2]) bush(-26.4 - k, z, .26, k ? 0xffc531 : 0xf27fa0);
if (STA) {
// S3 Riesenrad-Platz (Rad selbst dreht sich, siehe unten)
for (const s of [-1, 1]) { B.box(0xffffff, .95, -.1, 13 + s * .9, .2, 5.1, .2, { rz: -.42 }); B.box(0xffffff, 3.05, -.1, 13 + s * .9, .2, 5.1, .2, { rz: .42 }); }
shop(-.6, 7.6, 2.4, 1.8, 0xfff1d6, 0xf2882e); for (const [x, z] of [[5.8, 6.6], [6.2, 17.6], [-1, 19.2]]) tree(x, z, .75, true);
for (const [x, z] of [[4.6, 9], [5.4, 10.6]]) { B.cyl(0xffffff, x, 0, z, .06, 1.5); B.add(G.cone, x < 5 ? 0xe8442e : 0x2f9bcf, x, 1.6, z, .8, .5, .8); }
// S4 See
for (let i = 0; i < 12; i++) { const a = i * .52 + .2; if (i % 3) B.add(G.ball, 0xcfc8bd, 14.7 + Math.cos(a) * 3.1, .1, 9.1 + Math.sin(a) * 3.1, .32, .25, .3); }
B.box(0xa9743f, 17, .22, 8.4, 2.2, .1, .8); B.box(0xa9743f, 16.1, 0, 8.1, .1, .3, .1); tree(11.4, 6.3, .75); tree(18.4, 6.2, .8);
} else if (HAF) {
// Strand
shop(-.4, 7.6, 2.4, 1.8, 0xfff1d6, 0xf2882e); for (const [x, z, c] of [[3.4, 8.4, 0xe8442e], [5.4, 11.4, 0x2f9bcf], [3.2, 13.6, 0xffc531], [5.2, 16.4, 0xff86b0], [2.6, 18.4, 0x46c07a]]) { B.cyl(0xffffff, x, 0, z, .06, 1.7); B.add(G.cone, c, x, 1.8, z, 1.05, .6, 1.05); B.rbox(0xffffff, x + .3, 0, z + 1.1, .8, .1, 1.5, .04); B.rbox(c, x + .3, .1, z + .65, .7, .1, .4, .04); }
for (const [x, z] of [[-.9, 18.2], [6, 19.3], [6.1, 7]]) { B.cyl(0xa9743f, x, 0, z, .14, 2.3); for (let i = 0; i < 6; i++) B.box(0x4fae4a, x + Math.cos(i * 1.047) * .6, 2.3, z + Math.sin(i * 1.047) * .6, 1.3, .1, .36, { ry: -i * 1.047 }); B.add(G.ball, 0x8a5530, x + .15, 2.2, z + .15, .16, .16, .16); }
B.add(G.cone, 0xf0cf8e, 1.2, .35, 16.6, .75, .7, .75); B.box(0xe8442e, 1.2, .7, 16.6, .05, .6, .05); B.box(0x3f9bf0, 1.4, 1.05, 16.6, .4, .25, .04); B.add(G.ball, 0xff5a4e, 1.9, .3, 11.2, .3, .3, .3);
// Alter Segler im Hafenbecken
for (const [x, z, c] of [[11.6, 7.9, 0xe8442e], [6.6, 21.5, 0x46c07a]]) { B.add(G.cone, c, x, .5, z, .42, 1, .42); B.add(G.ball, 0xffffff, x, 1.05, z, .16, .16, .16); }
}
if (STA) {
// S5 Häuser mit Gemüsegarten
house(27, 8.4, 3, 2.8, 2, 0xfbe08c, 0xe2604a, false); house(31, 9.4, 2.6, 2.6, 1.9, 0xffffff, 0x3f9e8c);
for (let i = 2; i < 7; i++) for (let k = 0; k < 5; k++) B.add(G.ball, i % 3 ? 0x63bd4f : 0xe8442e, 25.3 + i, .16, 14.1 + k * 1.1, .24, .24, .24);
for (const [x, z] of [[25.2, 5.8], [29.2, 6], [32, 6.4], [32.2, 12.4]]) tree(x, z, .8);
} else if (HAF) {
// Containerlager
[[26.4, 7, 0, 3], [29.2, 7, 1, 2], [31.4, 7.2, 4, 1], [26.4, 8.6, 2, 2], [29.2, 8.6, 3, 1], [27.4, 16, 5, 3], [30.2, 16, 0, 2], [27.4, 17.6, 1, 2], [30.2, 17.6, 2, 1], [27.4, 19, 4, 1]].forEach(([x, z, c, n]) => { for (let i = 0; i < n; i++) kiste(x, i * 1.16, z, c + i * 2); });
B.rbox(0xffb81f, 31, .3, 11.6, 1.3, .6, .9, .1); B.box(0x39424e, 31.2, .9, 11.6, .1, 1, .8); B.box(0x39424e, 30.6, .9, 11.6, .1, 1, .8); B.box(0x39424e, 30.9, 1.85, 11.6, .9, .08, .9); B.box(0x39424e, 30.2, .1, 11.6, .1, 1.9, .7); B.box(0x9fb0bd, 29.8, .1, 11.6, .8, .08, .6);
}
// Laternen
for (const x of [-28, -13, 28]) { B.cyl(0x4d5564, x, 0, RZ - 3.15, .06, 2.3); B.add(G.ball, 0xfff3c0, x, 2.4, RZ - 3.15, .24, .24, .24); }

/* ---------- Bergdorf: Gipfel, Dorf am Hang, Seilbahn, gedeckte Holzbrücken ---------- */
const GIPFEL = [[-29, -35, 19, 1.15], [-13, -42, 20, 1.2], [3.5, -36, 13, 1], [20, -36, 18, 1.15], [37, -33, 15, 1.05], [-45, -14, 17, 1.15], [-46, 8, 12, .9], [52, -24, 13, 1]];
const ALM = [[1.2, -26.4, 4.4, 3.6], [15, -26.2, 4.4, 3.6], [30.5, -26, 4.6, 3.6], [-24.5, -25.4, 8.2, 3.6]];      // Stufen am Berg für ältere Bauwerke
const BAHN = { x: -12.8, z0: -4.6, y0: 3.7, z1: -29.5, y1: 14.2 };                                              // Seilbahn
const hoehe = (x, z) => {
  const A = Math.max(-21.2 - z, -33.2 - x), ab = Math.max(x - 33, z - 21, 0); let h = 0;
  if (A > 0) { h = 2 + Math.min(A, 7) * .7 + Math.max(0, A - 7) * .45 + ruf(x, z) * Math.min(1.3, A * .3); for (const [a, b, H, s] of GIPFEL) { const w = Math.atan2(z - b, x - a), d = Math.hypot(x - a, z - b); h = Math.max(h, H - s * d * (1 + .2 * Math.sin(w * 5 + a)) + ruf(x * 1.7, z * 1.7) * .5); } }
  if (x > -33.6 && x < 0 && z > -21.6 && z < -5) { const k = clamp((abstand(x, z) - 3.9) / 1.5, 0, 1) * clamp((-1.5 - x) / 3, 0, 1), u = -5 - z; h = Math.max(z < -21 ? h : 0, (.35 + u * .15 + ruf(x * 1.4, z * 1.4) * .22) * k); }
  for (const [a, b, y, w] of ALM) { const k = clamp((Math.hypot(x - a, z - b) - w) / 1.8, 0, 1); h = y + (h - y) * k; }
  { const k = clamp((Math.hypot(x - BAHN.x, z - BAHN.z1 + .6) - 2.4) / 2, 0, 1); h = BAHN.y1 - 3 + (h - BAHN.y1 + 3) * k; }
  if (ab > 0) h -= Math.min(ab, 3) * .45 + Math.max(0, ab - 3) * .9 - ruf(x, z) * Math.min(1, ab * .25);
  return Math.max(h, -17);
};
const alpen = (x0, x1, z0, z1, c, innen) => {
  const V3 = T.Vector3, a = new V3(), b = new V3(), SN = [0xffffff, 0xf1f6fd, 0xe3ecf8], FE = [0x8a96ab, 0x98a3b6, 0x7c889e], drin = (x, z) => x > -33.01 && x < 33.01 && z > -21.01 && z < 21.01;
  const H1 = (i, k) => { const x = x0 + i * c, z = z0 + k * c, s = Math.abs(Math.abs(x) - 33) < .1 || Math.abs(Math.abs(z) - 21) < .1 ? 0 : .22 * c, X = x + Math.sin(i * 7.1 + k * 3.7) * s, Z = z + Math.cos(i * 2.9 + k * 5.3) * s; return new V3(X, hoehe(X, Z), Z); };
  const nx = Math.round((x1 - x0) / c), nz = Math.round((z1 - z0) / c), P = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, k) => H1(i, k)));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const p = [P[i][k], P[i][k + 1], P[i + 1][k + 1], P[i + 1][k]]; if (innen ? Math.max(...p.map(q => q.y)) < .08 : p.every(q => drin(q.x, q.z)) || p.every(q => q.y < -16)) continue;
    for (const t of (i + k) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { const [u, v, w] = t.map(j => p[j]); a.subVectors(v, u).cross(b.subVectors(w, u)).normalize(); const m = (u.y + v.y + w.y) / 3, col = rgb(a.y > .6 ? SN[Math.floor((ruf(u.x * .5, u.z * .5) + 1.8) * .85 + 9) % 3] : FE[Math.floor(Math.abs(m) / 1.3) % 3]), n = clamp((-m - 5) / 10, 0, 1); a.y += .7; a.normalize();
      for (const q of [u, v, w]) { B.p.push(q.x, q.y - (innen && q.y < .08 ? .1 : 0), q.z); B.n.push(a.x, a.y, a.z); B.c.push(col[0] + (.86 - col[0]) * n, col[1] + (.93 - col[1]) * n, col[2] + (.99 - col[2]) * n, 0); } } }
};
const chalet = (x, z, w, d, h, y = 0, hang = 0) => {        // unten Stein, oben Holz, breites Schneedach, Giebel zum Tal
  const HO = [0xa8683c, 0x8f5530, 0xb9803f][Math.floor(rnd() * 3)], LA = [0xe8442e, 0x3f9e6a, 0x3f7fb5][Math.floor(rnd() * 3)], f = z + d / 2, st = 1.15 + hang;
  B.rbox(0xe9e4da, x, y - hang, z, w, st, d, .06); B.rbox(HO, x, y + 1.1, z, w + .16, h - 1.1, d + .16, .05);
  B.add(G.roof, 0x7a4a2c, x, y + h - .12, z, d + 1.1, w * .36, w + 1.3, { ry: Math.PI / 2 }); B.add(G.roof, 0xffffff, x, y + h + .1, z, d + 1.2, w * .36, w + 1.15, { ry: Math.PI / 2 });
  B.box(0x8d8a86, x + w * .28, y + h, z - d * .2, .4, w * .3 + .3, .4); B.box(0xffffff, x + w * .28, y + h + w * .3 + .3, z - d * .2, .46, .12, .46);
  B.box(0x7a4a2c, x, y + 1.15, f + .38, w * .92, .1, .6); B.box(HO, x, y + 1.25, f + .64, w * .92, .34, .07); B.box(0xe8442e, x, y + 1.56, f + .66, w * .86, .13, .14);
  B.winS(0x5b3a25, x - w * .22, y + .5, f, .56, 1); B.winS(0xffd98a, x + w * .22, y + .62, f, .6, .5);
  for (const q of [-.24, .24]) { B.winS(LA, x + q * w, y + 2, f + .09, 1, .66); B.winS(0xffe08a, x + q * w, y + 2, f + .11, .56, .6); B.winE(LA, x + w / 2 + .08, y + 1.95, z + q * d, 1, .62); B.winE(0xffe08a, x + w / 2 + .1, y + 1.95, z + q * d, .56, .56); }
};
const holzbruecke = (x, z, quer) => { const L = 7, X = quer ? x + L / 2 : x, Z = quer ? z : z + L / 2, q = (c, a, y, b, w, h, d) => quer ? B.box(c, X + b, y, Z + a, d, h, w) : B.box(c, X + a, y, Z + b, w, h, d);
  B.hoch = true; q(0x6b5444, 0, -.32, 0, 6.2, .3, L); for (const e of [-1, 1]) { q(0x9a5f35, e * 2.95, 0, 0, .2, 1.3, L); for (let i = 0; i < 4; i++) q(0x7a4a2c, e * 2.95, 0, -L / 2 + .25 + i * 2.16, .32, 3.3, .32); q(0x7a4a2c, e * 2.95, 3.1, 0, .3, .3, L); } q(0x2b2630, 0, 0, -L / 2 + 3.4, 5.7, 3.3, .2);
  q(0x8a5530, 0, 3.2, -L / 2 + .12, 6.2, .5, .16); for (const [c, o, k] of [[0x7a4a2c, 0, 0], [0xffffff, .22, .12]]) B.add(G.roof, c, X, 3.3 + o, Z, L + .5 + k, 1.9, 7.6, { ry: quer ? 0 : Math.PI / 2 });
  for (const u of [-1, 1]) q(0x8d97a8, 0, -9, u * 2.2, 4.6, 8.8, 1); B.hoch = false; };
if (BER) {
  B.hoch = true;
  alpen(-61, 57, -51, 47, 2, false); alpen(-33, 0, -21, -5, 1.05, true);
  for (const [x, w] of [[-9.5, 6.6], [22, 6.6], [RAILX, 5]]) portal(x, -21, w, x === RAILX ? 5 : 4.7, 'S'); portal(-33, RZ, 6.6, 4.7, 'O');
  // Viadukt der Bergbahn
  for (let i = 0; i < 160; i++) { const a = RAIL[i], b = RAIL[i + 1]; if (a[1] < 20.7) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, o = { ry }; B.box(0xb9bfca, x, -.75, z, l + .1, .7, 2.9, o); B.box(0xffffff, x, -.08, z, l + .1, .08, 2.7, o); for (const e of [-.64, .64]) B.box(0x7b848d, x - Math.sin(ry) * -e, 0, z - Math.cos(ry) * -e, l + .1, .06, .1, o);
    if (i % 9 === 2) B.box(0xa7aebb, x, -16, z, .9, 15.4, 2.4, o); }
  for (const x of NX) holzbruecke(x, 20.7, false); holzbruecke(32.7, RZ, true);
  // Häuser am Hang, Reihe um Reihe
  for (const [z, xs] of [[-12.4, [-24.4, -17]], [-20, [-31.4, -27.6, -24, -20.6, -17.2, -13.8]], [-8.6, [-32]], [-13, [-32.6, -8.2, -4.2]], [-17.6, [-5.6, -1.8]]]) for (const x0 of xs) { const x = x0 + rnd() * .5; if (abstand(x, z) < 4.6) continue; const w = 2.6 + rnd() * .5, d = 2.5; chalet(x, z, w, d, 2.8 + rnd() * .3, Math.max(hoehe(x - 1, z + 1.2), hoehe(x + 1, z + 1.2), 0) + .05, 1.4); }
  // Seilbahn: Talstation, Stütze, Bergstation
  { const q = BAHN, l = Math.hypot(q.z1 - q.z0, q.y1 - q.y0), a = Math.atan2(q.y1 - q.y0, q.z0 - q.z1); for (const e of [-.95, .95]) B.add(G.box, 0x39424e, q.x + e, (q.y0 + q.y1) / 2 + .1, (q.z0 + q.z1) / 2, l, .07, .07, { ry: Math.PI / 2, rz: a });
    { const z = -12.4, y = q.y0 + (q.z0 - z) / (q.z0 - q.z1) * (q.y1 - q.y0), b = hoehe(q.x, z); B.box(0xe8442e, q.x, b - .5, z, .42, y - b + .5, .42); B.box(0xe8442e, q.x, y - .05, z, 2.6, .24, .4); }
    { const y = q.y1 - 3; B.rbox(0xb9803f, q.x, y - .6, q.z1 - 1.4, 4, 3.2, 2.2, .1); B.box(0xe8442e, q.x, y + 3, q.z1 - .2, 4.4, .3, 4.4); B.box(0xffffff, q.x, y + 3.3, q.z1 - .2, 4.5, .22, 4.5); for (const e of [-1.9, 1.9]) B.box(0x7a4a2c, q.x + e, y - .4, q.z1 + 1.6, .24, 3.5, .24); } }
  B.hoch = false;
  { const x = BAHN.x, z = -3.6, h = 3; for (const e of [-2, 2]) B.rbox(0xb9803f, x + e, 0, z, .4, h + 1, 3.4, .06); B.rbox(0xb9803f, x, 0, z + 1.3, 4.2, 1.9, .5, .06); B.winS(0x9bd8f3, x, 1.05, z + 1.56, 3, 1); B.rbox(0xe8442e, x, h + .9, z, 5, .34, 4.3, .08); B.rbox(0xffffff, x, h + 1.2, z, 5.1, .24, 4.4, .1); B.box(0xe8442e, x, h - .4, z + 2.02, 3.6, .9, .14); for (let i = -1; i < 2; i++) { B.winS(0xffffff, x + i * 1.05, h + .06, z + 2.08, .56, .46); B.box(0xffffff, x + i * 1.05, h + .3, z + 2.12, .06, .22, .04, { noShadow: 1 }); } }
  chalet(-31, -4.1, 3, 2.6, 2.9);
  for (const [x, z] of [[-32.3, -4.4], [-27.1, -3.2], [-22.4, -4.6], [-19.6, -4.9], [-25.4, -4.4], [-16.2, -5.4], [-8.9, -4.6], [.4, -18.6], [3.6, -18.8], [12.6, -18.6], [15.6, -19.2], [32.2, 12.2], [31.8, 5.9], [25.2, 5.8], [18.4, 6.1], [6.4, 17.8], [-.6, 19.4], [-32.4, 20]]) tree(x, z, .85 + rnd() * .3);
  B.hoch = true;
  for (let i = 0; i < 260; i++) { const x = -44 + rnd() * 92, z = -33 + rnd() * 64, h = hoehe(x, z), d = z > 21 || x > 33; if (x > -33.6 && x < 33.6 && z > -21.6 && z < 21.6 && !(x < -1 && z < -5 && abstand(x, z) > 3.9) || h < -9 || h > 11 || Math.abs(hoehe(x + .7, z) - h) > .75 || Math.abs(hoehe(x, z + .7) - h) > .75 || Math.abs(x - BAHN.x) < 2 && z < 0 && z > -33 || ALM.some(e => Math.hypot(x - e[0], z - e[1]) < e[3] + .4)) continue;
    if (d && [...NX.map(n => Math.abs(x - n) < 4.4 && z > 20), Math.abs(z - RZ) < 4.6 && x > 32, Math.abs(x - 13.5) < 3.4 && z > 20].some(Boolean)) continue; if (!d && [-12.4, -20].some(q => Math.abs(z - q) < 2.1) && rnd() > .12 && x > -33 && x < -9) continue; tree(x, z, .75 + rnd() * .55, true, h - .15); }
  // Gipfelkreuz und gefrorener Wasserfall
  { const x = 18.1; for (let i = 0; i < 4; i++) B.box([0xbfe9f7, 0xe6f8fd, 0xa8dff2, 0xd6f3fb][i], x - .75 + i * .5, 0, -21.05 - i % 2 * .1, .5, 4.2 + i % 3 * .3, .4); }
  B.hoch = false;
  // Kristallmuseum
  { const x = -28.7, z = 8.3, ST = 0x5f6f92; B.rbox(ST, x, 0, z, 6.2, 2.7, 3.4, .1); B.rbox(0xffffff, x, 2.65, z, 6.6, .34, 3.8, .12); for (const q of [-2.1, 2.1]) { B.winS(0xffffff, x + q, 1.35, z + 1.7, 1.3, 1.5); B.winS(0xbfe9f7, x + q, 1.35, z + 1.72, 1.06, 1.26); } B.winS(0xffffff, x, 1.1, z + 1.7, 1.5, 2.1); B.winS(0x39424e, x, 1, z + 1.72, 1.2, 1.9); B.winE(0xbfe9f7, x + 3.1, 1.4, z, 1.6, 1.2);
    const K = KRISTALL(T); for (const [c, a, b, w, h, rx, rz] of [[0xa56be0, 0, 0, .75, 2.9, 0, 0], [0xc08af0, -.9, .2, .5, 2, 0, .45], [0x8a55d0, .95, .1, .55, 2.1, 0, -.45], [0xd9b0ff, .2, .7, .4, 1.5, .5, -.1], [0x7fd4f0, -2.3, .1, .42, 1.5, 0, .15], [0xffb7d5, 2.3, 0, .42, 1.5, 0, -.15]]) K(B, c, x + a, 2.9, z + b, w, h, rx, rz); }
  // Dorfplatz: Kirche mit Zwiebelturm, großer Tannenbaum mit Lichtern
  { const x = 3.9, z = 15.7; B.rbox(0xffffff, x, 0, z, 3, 2.7, 4.2, .06); B.add(G.roof, 0x8a4f35, x, 2.6, z, 4.7, 1.9, 3.7, { ry: Math.PI / 2 }); B.add(G.roof, 0xffffff, x, 2.85, z, 4.75, 1.85, 3.5, { ry: Math.PI / 2 }); for (const q of [-1.1, .3, 1.5]) { B.winE(0xffd98a, x + 1.5, 1.5, z + q, .5, 1.2); } B.winS(0x5b3a25, x + .5, .85, z + 2.1, .8, 1.6);
    const X = x - 1.5, Z = z + 1.1; B.rbox(0xffffff, X, 0, Z, 1.7, 5.2, 1.7, .05); B.rbox(0xe3d9c8, X, 5.1, Z, 1.9, .2, 1.9, .05); B.winS(0xffd98a, X, 1.7, Z + .85, .5, 1); B.add(G.cyl, 0xffffff, X, 4.1, Z + .86, .6, .08, .6, { rx: Math.PI / 2, noShadow: 1 }); B.box(0x17324d, X, 4.08, Z + .92, .08, .42, .04, { noShadow: 1 }); B.box(0x17324d, X + .13, 4.05, Z + .92, .3, .08, .04, { noShadow: 1 }); B.winE(0x5b3a25, X + .85, 4.2, Z, .6, .9);
    B.add(G.puff, 0x3f9e8c, X, 6.05, Z, 1.02, .95, 1.02); B.add(G.cone, 0x3f9e8c, X, 7.35, Z, .5, 1.3, .5); B.add(G.puff, 0xffffff, X, 6.6, Z, .72, .5, .72); B.add(G.ball, 0xffc531, X, 8.05, Z, .16, .16, .16); }
  { const x = 2.4, z = 9.4; B.cyl(0x7a5236, x, 0, z, .24, .8); for (let i = 0; i < 4; i++) B.add(G.cone, i % 2 ? 0x2c7a5a : 0x338a66, x, 1.5 + i * .95, z, 1.6 - i * .36, 1.7, 1.6 - i * .36); for (let i = 0; i < 26; i++) { const u = i / 26, a = i * 2.4, w = (1.62 - u * 1.4); B.add(G.ball, [0xe8442e, 0xffc531, 0x3f9bf0, 0xff86b0][i % 4], x + Math.cos(a) * w * .86, 1 + u * 3.7, z + Math.sin(a) * w * .86, .14, .14, .14); } for (let i = 0; i < 5; i++) B.box(0xffd34d, x + Math.cos(i * 1.2566 + 1.57) * .22, 5.35 + Math.sin(i * 1.2566 + 1.57) * .22 - .1, z, .2, .2, .12, { rz: i * 1.2566 }); }
  B.rbox(0xa8683c, -.6, 0, 7.6, 2.4, 2.1, 1.8, .06); B.winS(0xffd98a, -.6, 1.25, 8.5, 1.9, .8); B.box(0x7a4a2c, -.6, .8, 8.65, 2.2, .1, .4); B.add(G.roof, 0xffffff, -.6, 2.1, 7.6, 2.9, .9, 2.6); for (let i = 0; i < 6; i++) B.box(i % 2 ? 0xffffff : 0xe8442e, -1.6 + i * .4, 1.8, 8.75, .4, .1, .6, { rx: .4 });
  // Stall und Schlittenhunde
  B.rbox(0x9a5f35, 28.6, 0, 8.4, 4.6, 2.6, 3.2, .06); B.add(G.roof, 0x7a4a2c, 28.6, 2.5, 8.4, 5.4, 1.5, 4.3); B.add(G.roof, 0xffffff, 28.6, 2.75, 8.4, 5.45, 1.45, 4.1); B.winS(0x5b3a25, 28.6, 1, 10, 1.7, 1.9); for (const e of [-.42, .42]) B.box(0xffffff, 28.6 + e, .1, 10.05, .08, 1.8, .05, { noShadow: 1 }); B.winS(0xffd98a, 30.2, 1.4, 10, .6, .6); B.winE(0xffd98a, 30.9, 1.4, 8.4, .7, .7);
  { const Z = 0x9a6b45; for (let i = 0; i < 6; i++) for (const z of [14, 19]) { B.box(Z, 26.8 + i, 0, z, .14, .8, .14); if (i < 5) B.box(Z, 27.3 + i, .45, z, 1, .12, .08); } for (const x of [26.8, 31.8]) for (let i = 0; i < 5; i++) { B.box(Z, x, .45, 14.5 + i, .08, .12, 1); }
    const hund = (x, z, c, a) => { const C = Math.cos(a), S = Math.sin(a), q = (f, u, y, v, w, h, d) => B.box(f, x + C * u + S * v, y, z - S * u + C * v, w, h, d, { ry: a }); q(c, 0, .28, 0, .8, .36, .34); q(0xffffff, 0, .22, 0, .7, .1, .3); q(c, .5, .5, 0, .34, .34, .32); q(0xffffff, .7, .5, 0, .16, .18, .2); for (const e of [-.1, .1]) q(c, .46, .82, e, .1, .16, .08); q(c, -.48, .55, 0, .14, .34, .14); for (const u of [-.28, .28]) for (const v of [-.1, .1]) q(0xffffff, u, 0, v, .1, .28, .1); };
    for (const [x, z, c, a] of [[28, 15.4, 0x5f6b7c, -1.2], [29.4, 15.2, 0x8a6a4c, -1.7], [30.8, 15.6, 0x4d5564, -2], [28.8, 17.4, 0x7b8798, .3]]) hund(x, z, c, a); for (const e of [-.3, .3]) B.box(0xe8442e, 30.6, .05, 17.8 + e, 1.8, .08, .1); B.box(0xb9803f, 30.5, .25, 17.8, 1.4, .1, .75); B.box(0xb9803f, 29.9, .3, 17.8, .1, .7, .7); }
}

/* ---------- Kreuzungen ---------- */
// axis 0 = Hauptstraße (x), axis 1 = Querstraße oder Gleis (z)
const nodes = [...NX.map(x => ({ x, z: RZ, rail: false })), { x: RAILX, z: RZ, rail: true }].sort((a, b) => a.x - b.x);
for (const n of nodes) n.arme = armeVon(n.x);
const heads = [];                                          // Ampelköpfe
const FC = Math.cos(AZ), FS = Math.sin(AZ);
nodes.forEach((n, i) => {
  Object.assign(n, { cur: i === 1 ? 1 : 0, want: i === 1 ? 1 : 0, st: 'g', t: 0, occ: new Set(), ang: i === 1 ? 1 : 0, pop: 0, gate: 0 });
  const post = (x, z, axis) => {
    B.cyl(0x39424e, x, 0, z, .1, 1.7); B.rbox(0x2b3340, x, 1.6, z, 1.02, 2.62, .5, .18, { ry: AZ });
    heads.push({ n, axis, x: x + FS * .27, z: z + FC * .27 });
  };
  const o = HALF + .66;
  // Jeder Mast steht genau am Ende des farbigen Streifens, vor dem seine Autos halten
  if (n.rail) { post(n.x - 2.98, n.z + o, 0); post(n.x + 2.98, n.z - o, 0); post(n.x + 1.9, n.z - 3.9, 1); }
  else for (const c of n.arme) { const q = STOP - .12; c === 'W' ? post(n.x - q, n.z + o, 0) : c === 'O' ? post(n.x + q, n.z - o, 0) : c === 'N' ? post(n.x - o, n.z - q, 1) : post(n.x + o, n.z + q, 1); }
  if (n.rail) for (const s of [-1, 1]) B.rbox(0xe8442e, n.x + s * 2.3, 0, n.z - s * 2.95, .5, 1.1, .5, .08);
});
B.mesh().renderOrder = -11;                                // zuerst die Häuser, dann der Boden nur dort, wo er zu sehen ist

/* ---------- Schatten einmalig malen ---------- */
const mkTex = (w, h, draw, mip = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; return t;
};
const shadowTex = mkTex(2048, 1024, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const paint = (style, blur) => { g.filter = `blur(${blur}px)`; g.fillStyle = style; g.beginPath();
    for (const p of hulls) { p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] / W + .5) * w, (q[1] / H + .5) * h)); g.closePath(); } g.fill('nonzero'); };
  paint('#93a0cf', 1.6);
  g.filter = 'none'; g.fillStyle = '#fff'; g.fillRect(0, h - 6, 6, 6);
});
const gm = new T.Mesh(ground, flatMat(shadowTex)); gm.renderOrder = -10; gm.frustumCulled = false; scene.add(gm);
{ // Himmel
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying float v; void main(){ v = position.y*.5+.5; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `varying float v; void main(){ gl_FragColor = vec4(mix(${BER ? 'vec3(.88,.94,.99), vec3(.58,.80,.96)' : 'vec3(.80,.94,.98), vec3(.42,.74,.93)'}, v),1.); }` }));
  m.renderOrder = -20; m.frustumCulled = false; if (!HAF) scene.add(m);
}

/* ---------- Bewegliche Dinge ---------- */
const wheels = (b, xs, w, r = .3) => { for (const x of xs) for (const s of [-1, 1]) { b.add(G.cyl, 0x2b3340, x, r, s * w, r, .24, r, { rx: Math.PI / 2 }); b.add(G.cyl, 0xe8eef3, x, r, s * (w + .04), r * .5, .2, r * .5, { rx: Math.PI / 2 }); } };
const lampsOf = (b, l, w, y) => { for (const s of [-1, 1]) { b.rbox(0xfff6c9, l, y, s * w, .12, .24, .3, .05); b.rbox(0xd93025, -l, y, s * w, .12, .2, .28, .05); } };
const V = {
  car() { const b = new Build(); b.rbox(0xffffff, 0, .26, 0, 2.5, .62, 1.4, .2, { tint: 1 }); b.rbox(0x9bd8f3, -.12, .8, 0, 1.42, .56, 1.2, .16); b.rbox(0xffffff, -.14, 1.26, 0, 1.16, .16, 1.14, .08, { tint: 1 }); wheels(b, [-.76, .76], .62); lampsOf(b, 1.22, .44, .5); return b; },
  van() { const b = new Build(); b.rbox(0xffffff, 0, .28, 0, 2.7, .7, 1.45, .16, { tint: 1 }); b.rbox(0xffffff, -.35, .8, 0, 1.9, .95, 1.4, .16, { tint: 1 }); b.rbox(0x9bd8f3, .72, .9, 0, .5, .6, 1.22, .12); b.box(0xffffff, -.35, 1.0, 0, 1.3, .3, 1.42); wheels(b, [-.82, .84], .64, .32); lampsOf(b, 1.32, .46, .5); return b; },
  bus() { const b = new Build(); b.rbox(0xffc531, 0, .32, 0, 4.4, 1.75, 1.6, .2); b.box(0x7cc4e8, .05, 1.1, 0, 3.7, .56, 1.63); b.rbox(0xfff6e0, 0, 1.98, 0, 4, .18, 1.45, .08); b.box(0x7cc4e8, 2.0, .95, 0, .42, .74, 1.3); for (let i = -2; i < 3; i++) b.box(0xffc531, i * .78, 1.08, 0, .12, .6, 1.66); wheels(b, [-1.35, 1.35], .72, .36); lampsOf(b, 2.18, .52, .55); return b; },
  dump() { const b = new Build(); b.box(0x39424e, 0, .36, 0, 3.2, .2, 1.1); b.rbox(0xffb81f, 1.15, .4, 0, .95, 1.25, 1.4, .14); b.rbox(0x9bd8f3, 1.42, 1.0, 0, .5, .5, 1.2, .08); b.rbox(0xf08a24, -.5, .62, 0, 2.1, .85, 1.45, .1); b.add(G.ball, 0xa8743f, -.5, 1.42, 0, .95, .42, .6); wheels(b, [-1.1, -.35, 1.1], .64, .34); lampsOf(b, 1.62, .46, .55); return b; },
  mixer() { const b = new Build(); b.box(0x39424e, 0, .36, 0, 3.5, .2, 1.1); b.rbox(0x35c4c4, 1.3, .4, 0, .95, 1.3, 1.42, .14); b.rbox(0x9bd8f3, 1.58, 1.02, 0, .5, .5, 1.2, .08); b.add(G.taper, 0xffffff, -.95, 1.5, 0, .74, 1.3, .74, { rz: 1.25 }); b.add(G.taper, 0xff9f43, .1, 1.18, 0, .74, .9, .74, { rz: -1.9 }); b.box(0x7b848d, -1.7, 1.35, 0, .5, .12, .5, { rz: .5 }); wheels(b, [-1.2, -.45, 1.2], .64, .34); lampsOf(b, 1.78, .46, .55); return b; },
  wood() { const b = new Build(); b.box(0x39424e, 0, .4, 0, 3.7, .24, 1.3); b.rbox(0x46a86f, 1.4, .42, 0, .95, 1.35, 1.45, .14); b.rbox(0x9bd8f3, 1.68, 1.06, 0, .5, .5, 1.22, .08); for (const x of [-1.7, .7]) for (const q of [-1, 1]) b.box(0xffc531, x, .6, q * .68, .12, .95, .12); wheels(b, [-1.2, -.45, 1.3], .64, .34); lampsOf(b, 1.88, .46, .55); return b; },
  tank() { const b = new Build(); b.box(0x39424e, 0, .36, 0, 3.5, .2, 1.1); b.rbox(0xffffff, 1.3, .4, 0, .95, 1.3, 1.42, .14); b.rbox(0x9bd8f3, 1.58, 1.02, 0, .5, .5, 1.2, .08); b.add(G.cyl, 0xffffff, -.55, 1.25, 0, .7, 2.3, .7, { rz: Math.PI / 2, tint: 1 }); for (const x of [-1.5, -.55, .4]) b.add(G.cyl, 0xe8eef3, x, 1.25, 0, .73, .1, .73, { rz: Math.PI / 2 }); b.cyl(0x39424e, -.55, 1.9, 0, .22, .16); wheels(b, [-1.2, -.45, 1.2], .64, .34); lampsOf(b, 1.78, .46, .55); return b; },
  heavy() { const b = new Build(); b.box(0x39424e, 0, .4, 0, 5.2, .24, 1.2); b.rbox(0xffc531, 2.1, .42, 0, 1.15, 1.55, 1.5, .16); b.rbox(0x9bd8f3, 2.4, 1.15, 0, .55, .6, 1.3, .08); b.box(0xff8a1f, 2, 1.95, 0, .3, .2, 1); b.box(0xffc531, -.6, .6, 0, 4, .12, 1.5); for (let i = 0; i < 5; i++) b.box(i % 2 ? 0xffffff : 0xe8442e, -2.66, .5, -.6 + i * .3, .1, .3, .3); wheels(b, [-2.2, -1.5, -.8, 1.1, 2.1], .66, .32); lampsOf(b, 2.68, .5, .55); return b; },
  fire() { const b = new Build(); b.rbox(0xe8321f, -.25, .36, 0, 3.3, 1.2, 1.5, .1); b.rbox(0xe8321f, 1.5, .36, 0, 1.1, 1.5, 1.5, .18); b.box(0x9bd8f3, 1.72, 1.1, 0, .7, .5, 1.53); b.box(0xffffff, .1, .7, 0, 3.7, .2, 1.54); for (const s of [-1, 1]) b.box(0xd8e0e6, -.35, 1.72, s * .26, 3.4, .12, .12); for (let i = 0; i < 7; i++) b.box(0xd8e0e6, -1.8 + i * .48, 1.72, 0, .1, .1, .5); wheels(b, [-1.2, 1.2], .68, .36); lampsOf(b, 2.02, .5, .55); return b; }
};
const LEN = { car: 2.5, van: 2.7, bus: 4.4, dump: 3.5, fire: 4.1, mixer: 3.7, wood: 3.8, tank: 3.7, heavy: 5.4 };
const TOP = { car: 2.2, van: 2.5, bus: 2.9, dump: 2.6, fire: 2.9, mixer: 2.8, wood: 2.8, tank: 2.8, heavy: 4 };
const CAP = 30, fleet = {};
for (const k in V) fleet[k] = inst(V[k]().geo(), litMat, 'fire mixer wood tank heavy'.includes(k) ? 4 : CAP);
const PAINT = [0xff5a4e, 0x3f9bf0, 0x46c07a, 0xff9f43, 0xb27be0, 0xf5f7fa, 0xff86b0, 0x35c4c4].map(rgb);

// weicher Schatten unter Fahrzeugen
const softTex = mkTex(64, 64, g => { g.filter = 'blur(5px)'; g.fillStyle = 'rgba(40,46,84,.5)'; g.fillRect(12, 12, 40, 40); });
const flatQuad = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blob = inst(flatQuad, spriteMat(softTex, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: false }), 60, -5);
softTex.premultiplyAlpha = true;

// Pfeil auf der Kreuzung, Haltelinien
{ }
const arrowGeo = (() => { const s = new T.Shape([[-1.62, 0], [-.86, .68], [-.86, .25], [.86, .25], [.86, .68], [1.62, 0], [.86, -.68], [.86, -.25], [-.86, -.25], [-.86, -.68]].map(p => new T.Vector2(p[0], p[1]))); return new T.ShapeGeometry(s).rotateX(-Math.PI / 2); })();
const ringGeo = new T.RingGeometry(1.98, 2.3, 40).rotateX(-Math.PI / 2), discGeo = new T.CircleGeometry(2.05, 40).rotateX(-Math.PI / 2);
const discs = inst(discGeo, colMat, 8, -7.5), rings = inst(ringGeo, colMat, 8, -7.4);
const arrows = inst(arrowGeo, colMat, 8, -7), lines = inst(flatQuad, colMat, 32, -8);

// Lampen und Schein
const lampGeo = (() => { const b = new Build(); b.add(G.cyl, 0xffffff, 0, 0, 0, .33, .12, .33, { rx: Math.PI / 2, tint: 1 }); const g = b.geo(); g.attributes.paint.array.fill(1); return g; })();
const lampMat = new T.ShaderMaterial({ vertexShader: colMat.vertexShader, fragmentShader: colMat.fragmentShader });
const lamps = inst(lampGeo, lampMat, heads.length * 3);
const glowTex = mkTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.35, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const glow = inst(new T.PlaneGeometry(1, 1), spriteMat(glowTex, { transparent: true, blending: T.AdditiveBlending, depthWrite: false }), heads.length + 20, 5);

// Gesichter der Fahrer
const faceTex = mkTex(640, 128, g => {
  ['#ffd23f', '#ff5a3c', '#6fd36b'].forEach((c, i) => {
    g.save(); g.translate(64 + i * 128, 60);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.moveTo(-14, 48); g.lineTo(0, 66); g.lineTo(14, 48); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, 47, 0, 7); g.fill();
    g.fillStyle = g.strokeStyle = '#2b2233'; g.lineWidth = 7; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 17, -8, 7, 0, 7); g.fill(); if (i === 1) { g.beginPath(); g.moveTo(s * 28, -28); g.lineTo(s * 9, -19); g.stroke(); } }
    g.beginPath(); if (i === 0) { g.moveTo(-15, 20); g.lineTo(15, 20); } else if (i === 1) g.arc(0, 32, 15, Math.PI * 1.15, Math.PI * 1.85); else g.arc(0, 10, 19, .15 * Math.PI, .85 * Math.PI); g.stroke(); g.restore();
  });
  g.save(); g.translate(64 + 3 * 128, 60); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.moveTo(-14, 48); g.lineTo(0, 66); g.lineTo(14, 48); g.fill();   // „Stau davor“: Stoßstange an Stoßstange
  [[-25, '#3f9bf0'], [23, '#ff5a3c']].forEach(([x, c]) => { g.fillStyle = c; g.fillRect(x - 22, -4, 44, 20); g.fillRect(x - 13, -19, 26, 17); g.fillStyle = '#cfeefb'; g.fillRect(x - 8, -14, 16, 10); g.fillStyle = '#2b2233'; for (const w of [-12, 12]) { g.beginPath(); g.arc(x + w, 17, 7, 0, 7); g.fill(); } }); g.restore();
  g.save(); g.translate(64 + 4 * 128, 60); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.moveTo(-14, 48); g.lineTo(0, 66); g.lineTo(14, 48); g.fill();   // „da will einer heraus“: Laster mit Pfeil
  g.fillStyle = '#ffb81f'; g.fillRect(-40, -26, 32, 32); g.fillStyle = '#35a0c4'; g.fillRect(-6, -14, 18, 20); g.fillStyle = '#2b2233'; for (const x of [-28, 2]) { g.beginPath(); g.arc(x, 9, 8, 0, 7); g.fill(); } g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(-22, 24); g.lineTo(14, 24); g.lineTo(14, 14); g.lineTo(42, 30); g.lineTo(14, 46); g.lineTo(14, 36); g.lineTo(-22, 36); g.fill(); g.restore();
});
const faceQuads = [0, 1, 2, 3, 4].map(i => { const g = new T.PlaneGeometry(1.9, 1.9), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 5); return inst(g, spriteMat(faceTex, { transparent: true, depthTest: false, depthWrite: false }), 40, 8); });

// Zug
const trainParts = [
  (() => { const b = new Build(); b.rbox(0x17324d, 0, .42, 0, 4, .34, 1.5, .08); b.add(G.cyl, 0x2f7fd1, .65, 1.42, 0, .68, 2.5, .68, { rz: Math.PI / 2 }); b.add(G.cyl, 0x17324d, 1.92, 1.42, 0, .7, .14, .7, { rz: Math.PI / 2 }); b.add(G.cyl, 0xffc531, 1.98, 1.42, 0, .3, .14, .3, { rz: Math.PI / 2 }); for (const x of [-.1, .9]) b.add(G.cyl, 0xffc531, x, 1.42, 0, .71, .12, .71, { rz: Math.PI / 2 });
    b.rbox(0xe8442e, -1.3, .7, 0, 1.4, 1.95, 1.65, .12); b.box(0xbfe6f7, -1.3, 1.6, 0, .8, .65, 1.68); b.rbox(0x17324d, -1.3, 2.6, 0, 1.75, .2, 1.95, .1); b.cyl(0x17324d, 1.35, 1.9, 0, .2, .85); b.cyl(0xffc531, 1.35, 2.7, 0, .32, .2); b.add(G.ball, 0xffc531, .4, 2.12, 0, .32, .34, .32);
    b.add(G.roof, 0xe8442e, 2.15, .15, 0, 1.4, .55, .8, { ry: Math.PI / 2 });
    for (const x of [-1.2, 0, 1.2]) for (const s of [-1, 1]) { b.add(G.cyl, 0xe8442e, x, .5, s * .74, .5, .16, .5, { rx: Math.PI / 2 }); b.add(G.cyl, 0xffc531, x, .5, s * .8, .2, .16, .2, { rx: Math.PI / 2 }); } b.box(0xd8e0e6, 0, .45, .9, 2.8, .12, .08); return b; })(),
  (() => { const b = new Build(); b.box(0x39424e, 0, .5, 0, 3.4, .22, 1.4); b.rbox(0x46a86f, 0, .7, 0, 3.4, 1.65, 1.6, .12); b.box(0xfff1d6, 0, 1.35, 0, 3.0, .7, 1.62); for (let i = -1; i < 2; i++) b.box(0x7cc4e8, i * .98, 1.42, 0, .74, .56, 1.65); b.rbox(0xfff1d6, 0, 2.3, 0, 3.6, .22, 1.7, .1); wheels(b, [-1.1, 1.1], .6, .36); return b; })(),
  (() => { const b = new Build(); b.rbox(0xe58a35, 0, .55, 0, 3.4, 1.1, 1.55, .08); for (let i = 0; i < 6; i++) b.add(G.ball, 0x39424e, -1.25 + i * .5, 1.65, (i % 2 - .5) * .5, .48, .36, .5); wheels(b, [-1.1, 1.1], .6, .36); return b; })(),
  (() => { const b = new Build(); b.box(0x2f7fd1, 0, .55, 0, 3.5, .25, 1.5); for (const x of [-1.5, 1.5]) for (const s of [-1, 1]) b.box(0x2f7fd1, x, .7, s * .72, .12, 1, .12); wheels(b, [-1.1, 1.1], .6, .36); return b; })()
].map((b, i) => { if (BER && i < 2) { b = new Build(); const l = i ? 3.4 : 4; b.box(0x39424e, 0, .42, 0, l, .3, 1.4); b.rbox(0xe0301e, 0, .62, 0, l, 1.95, 1.65, .2); b.box(0x4e86a8, i ? 0 : -.2, 1.45, 0, l - .5, .62, 1.68); for (let k = -2; k < 3; k++) b.box(0xe0301e, k * .72, 1.42, 0, .14, .7, 1.7); b.box(0xffffff, 0, 1.1, 0, l + .02, .12, 1.69); b.rbox(0xe9eef3, 0, 2.5, 0, l + .1, .22, 1.6, .1); if (!i) { b.box(0x9bd8f3, 1.98, 1.45, 0, .08, .66, 1.3); b.box(0xffffff, 2, .85, 0, .06, .16, 1.2); for (const e of [-.5, .5]) b.box(0xfff6c9, 2.02, .72, e, .06, .2, .26); b.box(0x39424e, -.5, 2.7, 0, 1, .08, .9); b.box(0x39424e, -.5, 2.75, 0, .08, .7, .08, { rz: .5 }); b.box(0x39424e, -.35, 3.35, 0, .1, .06, 1.3); } wheels(b, [-1.15, 1.15], .6, .36); } return inst(b.geo(), litMat, 3); });
const KIT = BAUTEN(T, G, Build), GOODS = KIT.goods, CITY = KIT.STAEDTE[ORT];
const cargo = {}, cargoN = {};                            // jede Ware ein eigenes Modell, gezeichnet nur, wenn gerade etwas davon unterwegs ist
for (const k in GOODS) if (GOODS[k].f) { const b = new Build(); GOODS[k].f(b); cargo[k] = inst(b.geo(), litMat, 6); cargoN[k] = 0; }
const cargoPut = (k, x, y, z, c, s, q = 1) => { if (cargoN[k] < 6) put(cargo[k], cargoN[k]++, x, y, z, c, s, q); };
const SCHIFF = HAF && (() => { const b = new Build(), l = 7.8; b.rbox(0x17324d, -.4, 0, 0, l, 1.3, 2.5, .35); b.add(G.cone, 0x17324d, 4.1, .65, 0, .65, 2.1, 1.22, { rz: -Math.PI / 2 }); b.box(0xe8442e, -.4, .12, 0, l + .04, .3, 2.54); b.box(0xffffff, -.4, 1.18, 0, l + .06, .14, 2.56); b.box(0xc98f56, -.4, 1.3, 0, l - .4, .04, 2.2);
  b.rbox(0xffffff, -3.4, 1.3, 0, 1.5, 1.7, 2.1, .12); b.box(0x7cc4e8, -3.3, 2.2, 0, 1.4, .45, 2.14); b.rbox(0xffffff, -3.4, 2.95, 0, 1.8, .2, 2.4, .08); b.cyl(0xe8442e, -3.8, 3.1, 0, .36, 1.1); b.cyl(0x17324d, -3.8, 4.1, 0, .38, .25); b.box(0xffc531, 4, 1.3, 0, .1, 1.2, .1);
  const C = [0xe8442e, 0x3f9bf0, 0x46c07a, 0xffb81f, 0xb27be0, 0xff8a5c]; [[-1.75, 1.34, -.55, 0], [-1.75, 1.34, .55, 1], [-1.75, 2.3, -.55, 3], [-1.75, 2.3, .55, 2], [2.35, 1.34, -.5, 4], [2.35, 1.34, .5, 5]].forEach(([x, y, z, c]) => { b.rbox(C[c], x, y, z, 1.7, .94, 1, .05); }); return inst(b.geo(), litMat, 1); })();
const TRAIN = HAF ? [[0, -.6], [3, 1.6], [1, 3.8], [1, 6]] : [[0, 0], [3, 3.95], [1, 7.7], [1, 11.4], [2, 15.1]], TLEN = HAF ? 11.2 : 19;

// Schranke, Kran, Riesenrad, Boot, Wolken, Rauch
const barGeo = (() => { const b = new Build(); for (let i = 0; i < 7; i++) b.box(i % 2 ? 0xffffff : 0xe8442e, 0, -.09, -.35 - i * .76, .16, .2, .76); b.box(0x39424e, 0, -.2, .35, .34, .4, .5); return b.geo(); })();
const bars = [0, 1].map(i => { const m = new T.Mesh(barGeo, litMat); m.rotation.order = 'YXZ'; m.position.set(RAILX + (i ? 2.3 : -2.3), 1.15, RZ + (i ? -2.95 : 2.95)); m.rotation.y = i ? Math.PI : 0; scene.add(m); return m; });
const crane = (() => { const b = new Build(); b.rbox(0xffd34d, .3, 0, 0, 1, .9, .9, .1); b.rbox(0x9bd8f3, .6, .2, .1, .5, .5, .8, .05); b.box(0xf2b01e, 2.6, .95, 0, 8.4, .16, .16); b.box(0xf2b01e, 2.2, 1.5, 0, 6.4, .1, .1, { rz: -.09 }); for (let i = 0; i < 9; i++) b.box(0xf2b01e, -.4 + i * .75, 1.05, 0, .08, .6 - i * .04, .08, { rz: i % 2 ? .5 : -.5 }); b.box(0x7b848d, -1.4, .5, 0, .8, .8, .9); const m = b.mesh(); m.position.set(-9.8, 9.9, 14.6); return m; })();
const klappen = HAF && [0, 1].map(i => { const b = new Build(); b.box(0x857f86, .82, -.1, 0, 1.62, .14, 4.8); for (const s of [-1, 1]) { b.box(0xb98a55, .82, -.1, s * 2.9, 1.62, .16, 1); b.box(0xe8442e, .82, .06, s * 3.35, 1.62, .4, .1); } for (let k = 0; k < 6; k++) b.box(k % 2 ? 0xffffff : 0xe8442e, 1.6, -.08, -2 + k * .8, .08, .14, .8); const m = b.mesh(); m.rotation.order = 'YXZ'; m.position.set(i ? 10.2 : 6.9, .04, RZ); m.rotation.y = i ? Math.PI : 0; return m; });
const unterwasser = HAF && inst(flatQuad, colMat, 1, -9);
const wheel = (() => { const b = new Build(); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.2832, x = Math.cos(a) * 3.3, y = Math.sin(a) * 3.3;
  for (const z of [-.55, .55]) b.add(G.box, 0xff86b0, x, y, z, .14, 1.36, .14, { rz: a }); if (i % 2) b.add(G.box, 0xffffff, x, y, 0, .1, .1, 1.1); }
  const m = b.mesh(); m.position.set(2, 4.6, 13); return m; })();
const spokes = (() => { const b = new Build(); for (let i = 0; i < 8; i++) for (const z of [-.55, .55]) b.add(G.box, 0xffffff, 0, 0, z, .08, 6.6, .08, { rz: i * Math.PI / 8 }); b.add(G.cyl, 0xffc531, 0, 0, 0, .45, 1.9, .45, { rx: Math.PI / 2 }); const m = b.mesh(); wheel.add(m); return m; })();
const cabin = (() => { const b = new Build(); b.rbox(0xffffff, 0, -.95, 0, .95, .5, .8, .12, { tint: 1 }); for (const q of [-.42, .42]) b.box(0xffffff, q, -.5, -.3, .06, .55, .06); b.box(0xffffff, 0, -.02, -.3, .95, .08, .1, { tint: 1 }); return inst(b.geo(), litMat, 8); })();
const boat = (() => { const b = new Build(); b.rbox(0xe8442e, 0, 0, 0, 1.7, .4, .8, .18); b.box(0xfff1d6, 0, .36, 0, 1.3, .06, .55); b.box(0x8b5e3c, .1, .3, 0, .08, 1.9, .08); b.add(G.roof, 0xffffff, -.32, .7, 0, .06, 1.4, .9, { ry: Math.PI / 2 }); const m = b.mesh(); return m; })();
const cloudGeo = (() => { const b = new Build(); for (const [x, y, z, r] of [[0, .9, 0, 1.9], [-1.9, .5, .1, 1.35], [1.9, .5, 0, 1.45], [-.8, .4, 1, 1.35], [.9, .5, .9, 1.3], [-3, .2, .1, .85], [3.1, .2, .2, .9]]) b.add(G.puff, 0xffffff, x, y, z, r, r * .82, r); const g = b.geo(), a = g.attributes.paint.array; for (let i = 0; i < a.length; i++) a[i] = 1; return g; })();
const cloudAt = HAF || BER ? [] : [[-34, RZ, 1], [34, RZ, 1], ...NX.flatMap(x => [[x, -22.4, 0], [x, 22.2, 0]]), [11.8, 22.4, 0]];
const deco = HAF ? [[-4, -48, 1.1, 14], [40, -31, .9, 13], [-38, -38, 1, 11]] : BER ? [[44, 30, 1.7, -13], [24, 41, 1.9, -14], [2, 42, 1.6, -14], [-22, 40, 1.8, -14], [50, 8, 1.7, -13], [34, 36, 1.5, -15], [-42, 32, 1.6, -13], [47, -8, 1.4, -11]] : [[-37, -14, .8], [38, -13, .9], [39, 15, .7], [-39, 15, .9], [-13, 25, .6], [30, 26, .6]];
const wellen = HAF && inst(flatQuad, colMat, 46, -9.6), WELLE = []; if (HAF) for (let i = 0; i < 900 && WELLE.length < 46; i++) { const x = -66 + Math.random() * 100, z = -30 + Math.random() * 84; if (!(x > 9 && x < 21 && z > 10 && z < 24) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(q => !imLand(x + q[0], z + q[1]))) WELLE.push([x, z, Math.random() * 6]); }
const gondel = BER && (() => { const b = new Build(); b.rbox(0xffffff, 0, -2.1, 0, 1.15, 1.25, 1.3, .16, { tint: 1 }); b.box(0x9bd8f3, 0, -1.55, 0, 1.18, .5, 1.05); b.box(0x9bd8f3, 0, -1.55, 0, .9, .5, 1.33); b.rbox(0xffffff, 0, -.9, 0, 1.2, .14, 1.35, .06); b.box(0x39424e, 0, -.85, 0, .1, .95, .1); return inst(b.geo(), litMat, 8); })();
const clouds = inst(cloudGeo, litMat, cloudAt.length + deco.length);
const smoke = inst(G.ball.clone(), new T.ShaderMaterial({ vertexShader: 'varying float v; void main(){ v = .82 + normal.y*.16; gl_Position = projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(v,v,min(v*1.03,1.),1.); }' }), 22);
const puffs = Array.from({ length: 22 }, () => ({ t: 9 })); let pi = 0, pt = 0;

/* ---------- Straßennetz ---------- */
const lanes = [], ways = [];
const mkLane = (x0, z0, x1, z1, end, axis) => { const len = Math.hypot(x1 - x0, z1 - z0), l = { x0, z0, dx: (x1 - x0) / len, dz: (z1 - z0) / len, len, end, axis, cars: [], out: [], all: [], ex: x1, ez: z1 }; lanes.push(l); return l; };
const spawns = [];
const into = new Map(), from = new Map(), key = (n, dx, dz) => nodes.indexOf(n) + ':' + dx + ':' + dz;
const road = (axis, fix, list, lim, open = true, zu = false) => {          // open = false: am rechten Ende ist Schluss, zu = true: am oberen
  for (const d of [1, -1]) {
    const dx = axis ? 0 : d, dz = axis ? d : 0, off = axis ? -d * LANE : d * LANE;     // rechts fahren
    const ns = d > 0 ? list : [...list].reverse(); let at = -d * lim, prev = null;
    for (let i = 0; i <= ns.length; i++) {
      if (!open && d > 0 && i === ns.length) break;
      if (!open && d < 0 && !i) { at = ns[0].x - STOP; prev = ns[0]; continue; }
      if (zu && d < 0 && i === ns.length) break;
      if (zu && d > 0 && !i) { at = ns[0].z + STOP; prev = ns[0]; continue; }
      const n = ns[i], stop = n ? (n.rail ? 3.1 : STOP) : 0, c = n ? (axis ? n.z : n.x) : 0, to = n ? c - d * stop : d * lim;
      const l = axis ? mkLane(fix + off, at, fix + off, to, n, 1) : mkLane(at, fix + off, to, fix + off, n, 0);
      if (prev) from.set(key(prev, dx, dz), l); else { spawns.push(l); }
      if (n) { into.set(key(n, dx, dz), l); at = c + d * stop; } prev = n;
    }
  }
};
if (WEGE) for (const w of WEGE) for (const hin of [true, false]) {      // jede Straße hat zwei Spuren, eine je Richtung
  const [a, s, b, t] = hin ? [w.a, w.s, w.b, w.t] : [w.b, w.t, w.a, w.s], p = versetzt(hin ? w.p : w.p.slice().reverse(), LANE), N = x => nodes.find(n => n.x === x) || null, von = a === null ? null : N(a), zu = b === null ? null : N(b), e = p.length - 1;
  const l = mkLane(...p[0], ...p[e], zu, zu ? +(t === 'N' || t === 'S') : 0); if (!zu) l.axis = +(s === 'N' || s === 'S');
  if (!w.gerade) { l.path = { p, at: [0] }; for (let i = 1; i <= e; i++) l.path.at.push(l.path.at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); l.len = l.path.at[e]; }
  if (zu) { l.dx = -SEITE[t][0]; l.dz = -SEITE[t][1]; into.set(key(zu, l.dx, l.dz), l); } if (von) from.set(key(von, SEITE[s][0], SEITE[s][1]), l); else spawns.push(l); }
else { road(0, RZ, nodes, EX + 1.6);
for (const x of NX) road(1, x, nodes.filter(n => !n.rail && n.x === x).sort((a, b) => a.z - b.z), EZ + 1.6, true, BER && x === -21); }
for (const n of nodes) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const a = into.get(key(n, dx, dz)); if (!a) continue;
  const mk = (b, turn) => { const p0 = [a.ex, a.ez], p2 = [b.x0, b.z0], p1 = turn ? [dx ? p2[0] : p0[0], dx ? p0[1] : p2[1]] : [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
    let len = 0, q = p0; for (let i = 1; i <= 12; i++) { const t = i / 12, r = [0, 1].map(k => (1 - t) * (1 - t) * p0[k] + 2 * t * (1 - t) * p1[k] + t * t * p2[k]); len += Math.hypot(r[0] - q[0], r[1] - q[1]); q = r; }
    const w = { p0, p1, p2, len, to: b, node: n, turn: !!turn, left: turn === 'L', a, cars: [] }; a.all.push(w); if (w.left) a.L = w; else a.out.push(w); if (!turn) a.S = w; if (turn === 'R') a.R = w; ways.push(w); };
  const s = from.get(key(n, dx, dz)); if (s) mk(s, false);
  const r = !n.rail && from.get(key(n, -dz || 0, dx || 0)); if (r) mk(r, 'R');
  const l = !n.rail && from.get(key(n, dz || 0, -dx || 0)); if (l) mk(l, 'L'); a.opp = into.get(key(n, -dx || 0, -dz || 0));
}
const AW = [0, 0], aufWeg = (e, s) => { const { p, at } = e.path, n = p.length - 1; let i = clamp(Math.floor(s / e.len * n), 0, n - 1); while (i > 0 && at[i] > s) i--; while (i < n - 1 && at[i + 1] < s) i++;
  const t = (s - at[i]) / (at[i + 1] - at[i]); AW[0] = p[i][0] + (p[i + 1][0] - p[i][0]) * t; AW[1] = p[i][1] + (p[i + 1][1] - p[i][1]) * t; return AW; };
const poseOf = (e, s, o) => {
  if (e.p0) { const t = clamp(s / e.len, 0, 1), u = 1 - t, { p0, p1, p2 } = e; o.x = u * u * p0[0] + 2 * t * u * p1[0] + t * t * p2[0]; o.z = u * u * p0[1] + 2 * t * u * p1[1] + t * t * p2[1];
    const dx = u * (p1[0] - p0[0]) + t * (p2[0] - p1[0]), dz = u * (p1[1] - p0[1]) + t * (p2[1] - p1[1]), l = Math.hypot(dx, dz); o.dx = dx / l; o.dz = dz / l; if (o.k === 'heavy' && e.turn && !e.left) { const q = 2.2 * t * u; o.x -= o.dz * q; o.z += o.dx * q; } }      // Schwertransporte nehmen Rechtskurven innen, sonst schwenkt die Nase in die Gegenspur
  else if (e.path) { const h = (o.len || 2) * .33, a = aufWeg(e, s - h), ax = a[0], az = a[1], b = aufWeg(e, s + h), l = Math.hypot(b[0] - ax, b[1] - az); o.x = (ax + b[0]) / 2; o.z = (az + b[1]) / 2; o.dx = (b[0] - ax) / l; o.dz = (b[1] - az) / l; }   // Vorder- und Hinterachse folgen der Kurve
  else { o.x = e.x0 + e.dx * s; o.z = e.z0 + e.dz * s; o.dx = e.dx; o.dz = e.dz; } return o;
};

/* ---------- Autos ---------- */
const cars = [], GAP = .45;
const chooseWay = c => { tryPark(c); if (c.plan && !c.plan.length && c.e.end && !c.exit) c.plan = null; if (c.plan) { const p = c.plan.shift(); c.next = p && c.e.end ? c.e[p] : null; return; } const o = c.e.out; c.next = !o ? null : o.length > 1 && c.k !== 'fire' ? (Math.random() < .7 ? o[0] : o[1]) : o[0] || null; };
const spawn = (kind, lane) => {
  const l = lane || pick(spawns), last = l.cars[l.cars.length - 1]; const k = kind || pick(['car', 'car', 'car', 'car', 'van', 'van', 'bus', 'dump']);
  if (last && last.s - last.len / 2 < LEN[k] + 1.4 || l.bar != null && l.bar < LEN[k] + 1) return null;
  const c = { k, len: LEN[k], e: l, s: LEN[k] / 2 - .4, v: 3.5, col: pick(PAINT), wait: 0, smile: 0, hop: 0, go: null, honk: 8 + Math.random() * 10, x: 0, z: 0, dx: 1, dz: 0 };
  chooseWay(c); l.cars.push(c); cars.push(c); poseOf(l, c.s, c); return c;
};
const over = n => n.rail ? .55 : 1.3;                     // so weit darf ein Heck noch auf dem Zebrastreifen stehen
const fits = (lane, n, c) => {                            // passen alle Autos dieser Spur plus c hintereinander?
  let sum = c.len + .15; for (const o of lane.cars) sum += o.len + GAP + (lane.path ? .55 : 0);
  for (const o of n.occ) if (o.go && o.go.to === lane && o.e !== lane) sum += o.len + GAP;
  return sum <= lane.len + over(n);
};
const roomFor = (w, c) => {
  if (w.to.end) return fits(w.to, w.node, c);
  const t = w.to.cars, l = t[t.length - 1]; let room = l ? l.s - l.len / 2 + (l.v > 3 ? 4 : 0) : 99;
  for (const o of w.node.occ) if (o.e !== w.to && o.go && o.go.to === w.to) room -= o.len + GAP;
  return room > c.len + GAP - over(w.node);
};
const mayGo = (c, dist) => {
  const w = c.next, n = w.node, ax = c.e.axis;
  if (n.cur !== ax) return false;
  if (n.st === 'y' ? dist > c.v * c.v / 12 : n.st !== 'g') return false;
  for (const o of n.occ) if (o.axis !== undefined ? o.axis !== ax : o.from !== ax) return false;
  if (w.to.bar != null && w.to.bar < 5) { c.lass = .4; return false; }       // dort fädelt gerade ein Laster ein
  if (w.to.hold && !(w.to.end && w.to.end.rail && (w.to.end.cur || w.to.end.st !== 'g'))) { if (n.st === 'g') { c.lass = .4; } return false; }
  for (const o of n.occ) if (o.go && o.go !== w && o.go.a === c.e) {    // Vordermann biegt anders ab: erst sein Heck vorbeilassen
    const tail = (o.e === o.go ? o.s : o.e === o.go.to ? o.go.len + o.s : -9) - o.len / 2;
    if (tail < (o.go.left ? o.go.len * .85 : o.go.turn ? o.go.len * 1.2 : 3.4)) return false;
  }
  const op = c.e.opp, f = op && op.cars.find(o => !o.go);
  for (const o of n.occ) if (o.go && o.go.a === op && (w.left || o.go.left)) return false;
  if (f && w.left && c.wait < 4 && op.len - f.s < 8) return false;                    // Gegenverkehr zuerst ...
  if (f && !w.left && f.next && f.next.left && f.wait >= 4 && op.len - f.s < 3 && roomFor(f.next, f)) return false;  // ... aber nicht ewig
  if (roomFor(w, c)) return true;
  if (n.st === 'g') { c.jam = .4; if (w.to.end && c.wait > 2) w.to.end.help = .4; }        // Grün, aber dahinter ist kein Platz
  return false;
};
const exitFree = c => { const o = c.e.cars[c.e.cars.indexOf(c) - 1]; return !o || o.s - o.len / 2 - c.exit.s - c.len / 2 > 2.6; };   // Platz zum Ausscheren
const stepCar = (c, i, dt) => {
  const e = c.e, front = c.s + c.len / 2, max = c.k === 'fire' ? 7.5 : 5.6;
  let gap = 99; const lead = i > 0 ? e.cars[i - 1] : null;
  if (lead) gap = lead.s - lead.len / 2 - front - GAP - (e.path ? .55 : 0);      // in Kurven etwas mehr Abstand, damit sich Ecken nicht berühren
  const ahead = (w, base) => { const l = w.cars[w.cars.length - 1]; if (l) gap = Math.min(gap, base + l.s - l.len / 2 - GAP); else { const m = w.to.cars[w.to.cars.length - 1]; if (m) gap = Math.min(gap, base + w.len + m.s - m.len / 2 - GAP); } };
  if (e.p0) { if (!lead) { const m = e.to.cars[e.to.cars.length - 1]; if (m) gap = Math.min(gap, e.len - front + m.s - m.len / 2 - GAP); } }
  else if (c.next) {
    const dist = e.len - front;
    if (!c.go && !lead && dist < 6) { if (mayGo(c, dist)) { if (dist < .25 + c.v * dt * 2) { c.go = c.next; c.from = e.axis; c.go.node.occ.add(c); if (c.wait > 6) c.smile = 2; } } else gap = Math.min(gap, dist - .15); }
    if (c.go || dist < 6) { ahead(c.next, dist); for (const w of e.all) if (w !== c.next) { const l = w.cars[w.cars.length - 1]; if (l && l.s < 3.6) gap = Math.min(gap, dist + l.s - l.len / 2 - GAP); } }
  }
  if (HAF && c.jam > 0 && c.wait > 9 && !c.go && !c.plan && !e.p0) { const o = e.out.find(w => w !== c.next && roomFor(w, c)); if (o) c.next = o; }   // im Kreis festgefahren: anderen Weg nehmen
  if (c.exit && c.exit.lane === e && !exitFree(c)) gap = Math.min(gap, c.exit.s - c.s);
  if (e.bar != null && front <= e.bar + .01 && e.bar - front < 6) c.lass = .4;
  if (e.bar != null && front <= e.bar + .01) gap = Math.min(gap, e.bar - front);
  for (const q of cars) if (!q.e && Math.abs(q.x - c.x) < 9 && Math.abs(q.z - c.z) < 9) for (const u of [-.32, 0, .32]) {   // Laster, die gerade abbiegen oder rangieren
    const ax = q.x + q.dx * q.len * u - c.x, az = q.z + q.dz * q.len * u - c.z, f = ax * c.dx + az * c.dz;
    if (f > 0 && Math.abs(ax * c.dz - az * c.dx) < 1.65) gap = Math.min(gap, f - c.len / 2 - 1.3);
  }
  const want = Math.min(max * (e.turn ? .72 : 1), Math.sqrt(12 * Math.max(gap, 0)));
  c.v = c.v < want ? Math.min(want, c.v + 6 * dt) : Math.max(want, c.v - 22 * dt);
  let ds = c.v * dt; if (ds > gap) ds = Math.max(0, gap); c.s += ds;
  if (!e.p0 && c.next && !c.go) c.s = Math.min(c.s, e.len - c.len / 2);
  if (c.v < .4) c.wait += dt; else if (c.v > 2.5) c.wait = Math.max(0, c.wait - dt * 6);
  c.jam = Math.max(0, (c.jam || 0) - dt); c.lass = Math.max(0, (c.lass || 0) - dt); c.smile = Math.max(0, c.smile - dt); c.hop = Math.max(0, c.hop - dt * 2.5);
  if (c.wait > GEDULD[EINST.geduld][1] && (c.honk -= dt) < 0) { c.honk = 22 + Math.random() * 20; c.hop = 1; sound('honk'); }
};
const moveOn = c => {
  if (c.exit && c.exit.lane === c.e && c.s >= c.exit.s - .02 && exitFree(c)) { c.e.cars.splice(c.e.cars.indexOf(c), 1); if (c.go) { c.go.node.occ.delete(c); c.go = null; } const x = c.exit; c.exit = null; c.e = null; drive(c, x.path, c.arrive); return; }
  if (c.s <= c.e.len) return;
  const e = c.e; e.cars.splice(e.cars.indexOf(c), 1); c.s -= e.len;
  if (e.p0) { c.e = e.to; c.e.cars.push(c); chooseWay(c); }
  else if (c.next) { c.e = c.next; c.e.cars.push(c); c.next = null; }
  else { cars.splice(cars.indexOf(c), 1); c.gone = true; }
};

/* ---------- Ampeln schalten ---------- */
const crowd = (n, ax) => {                                 // alle Autos, die auf diese Kreuzung zufahren oder dort warten
  if (n.rail && ax === 1) return train.on && train.wait > .5 ? TRAIN.map((_, i) => ({ train: i })) : [];   // ein wartender Zug zählt mit all seinen Wagen
  const o = []; for (const l of lanes) if (l.end === n && l.axis === ax) for (const c of l.cars) if (!c.go && l.len - c.s < 13) o.push(c); return o;
};
const look = (n, dt) => { const e = n.eye;
  e.see = [crowd(n, 0), crowd(n, 1)];
  if (n.st !== 'g' || n.want !== n.cur) { e.count = -1; return; }
  const other = e.see[1 - n.cur], mine = e.see[n.cur];
  if (e.count < 0) { if ((e.nap = Math.max(0, (e.nap || 0) - dt)) === 0 && n.t > 3 && other.length > mine.length) { e.count = 0; e.said = 0; } return; }
  e.count += dt; const upto = Math.min(other.length, Math.floor(e.count / .28) + 1);
  if (upto > e.said) { e.said = upto; sound('n' + Math.min(upto, 8)); }
  if (other.length <= mine.length) e.count = -1;          // drüben sind es inzwischen genauso viele
  else if (e.count > other.length * .28 + .45) { e.count = -1; n.want = 1 - n.cur; n.pop = 1; sound('tick'); }
};
const PERIOD = [10, 5];                                   // Schildkröte, Hase (Sekunden Grün)
const flip = n => { if (n.eye) { n.eye.nap = 8; n.eye.count = -1; }   // von Hand geschaltet: das Auge wartet erst einmal
  n.want = 1 - n.want; n.pop = 1; if (n.st === 'y' && n.want === n.cur) n.st = 'g'; sound('tap'); };
const stepNode = (n, dt) => {
  n.t += dt; n.help = Math.max(0, (n.help || 0) - dt);
  if (n.eye) look(n, dt);
  if (n.clock) { const k = n.clock; if (n.st === 'g' && n.want === n.cur) { if ((k.t -= dt) <= 0) { n.want = 1 - n.cur; n.pop = 1; k.t = 0; sound('tick'); } } else k.t = PERIOD[k.fast ? 1 : 0]; }
  if (n.st === 'g' && n.want !== n.cur) { n.st = 'y'; n.t = 0; }
  if (n.st === 'y' && n.t > .9) { n.st = 'r'; n.t = 0; }
  if (n.st === 'r') { let busy = false; for (const o of n.occ) if ((o.axis ?? o.from) !== n.want) busy = true;
    if (busy) n.t = Math.min(n.t, .1); if (n.t > (n.rail ? 1 : .3)) { n.cur = n.want; n.st = 'g'; n.t = 0; } }
  const shut = n.rail && (n.cur === 1 ? !(n.st === 'r' && n.want === 0 && n.t > .1) : n.st === 'r' && n.want === 1 && n.t > .1);
  n.gate += clamp((shut ? 1 : 0) - n.gate, -dt * 1.5, dt * 1.5);
  n.ang += (n.want - n.ang) * Math.min(1, dt * 11); n.pop = Math.max(0, n.pop - dt * 2.6);
};

/* ---------- Zug ---------- */
const train = { on: false, f: 0, v: 0, axis: 1, rest: 6, wait: 0, logs: true, good: 'logs', served: false, board: 0 };
const rail = nodes.find(n => n.rail);
const startTrain = () => { if (!train.on) Object.assign(train, { good: trainGood(), on: true, f: 1, v: 4, wait: 0, logs: true, served: false, board: 0 }); callFolk(); sound(HAF ? 'horn' : 'whistle'); };
const stepTrain = dt => {
  if (!train.on) { if ((train.rest -= dt) < 0) startTrain(); return; }
  let gap = 99; const front = train.f + 2.2;
  const lift = train.logs && yard.truck && !yard.truck.load && train.good === yard.good, load = lift || !train.served || train.board > 0;
  if (lift && RSTOP - front < .1) yard.t += dt * 1.4;
  if (!train.served && RSTOP - front < .1) { train.served = true; train.board = 9; alight(); }
  if (train.board > 0) train.board = folk.some(p => p.rail) ? train.board - dt : 0;
  if (front <= RSTOP) { if (!load && rail.cur === 1 && rail.st === 'g' && ![...rail.occ].some(o => o !== train)) { if (RSTOP - front < .5) { rail.occ.add(train); if (train.wait > 2) sound(HAF ? 'horn' : 'whistle'); } } else gap = RSTOP - front; }
  const want = Math.min(6.5, Math.sqrt(5 * Math.max(gap, 0)));
  train.v = train.v < want ? Math.min(want, train.v + 2.2 * dt) : Math.max(want, train.v - 9 * dt);
  train.f += Math.min(train.v * dt, Math.max(gap, 0));
  train.wait = train.v < .3 && !load ? train.wait + dt : 0;
  if (train.f - TLEN + 1.8 > RCLEAR) rail.occ.delete(train);
  if (train.f - TLEN > RL) { train.on = false; train.rest = 6; rail.occ.delete(train); }
  if (!BER && (pt -= dt) < 0 && train.f > (HAF ? 12 : 5.5)) { pt = train.v > 1 ? .24 : 1.1; const fo = HAF ? -7 : 1.35, p = onRail(train.f + fo, tmpR); if (train.f + fo < RL) puffs[pi = (pi + 1) % 22] = { t: 0, x: p.x, z: p.z }; }
};

/* ---------- Lieferkette: Beton und Holz lassen das Haus wachsen ---------- */
const mkPath = pts => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'); return { p: c.getSpacedPoints(60).map(q => [q.x, q.z]), len: c.getLength() }; };
const onPath = (path, s, o) => { const f = clamp(s / path.len, 0, .9999) * 60, i = Math.floor(f), t = f - i, a = path.p[i], b = path.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.dx = (b[0] - a[0]) / l; o.dz = (b[1] - a[1]) / l; };
const DOCK = [-12, 12], POUR = [-12.8, 9.6], YARD = [15.4, -7.75];
const WOOD_IN = mkPath([[-6.2, 9.4], [-6.5, 10.7], [-8.2, 11.9], [-10.2, 12], DOCK]), WOOD_WAIT = mkPath([DOCK, [-14, 12], [-16.2, 12]]), WOOD_GO = mkPath([[-16.2, 12], [-18, 11.8], [-19.4, 10.7], [-19.8, 8.9]]);
const MIX_IN = mkPath([[-6.2, 7.4], [-6.6, 8.6], [-8.2, 9.5], [-10.2, 9.6], POUR]), MIX_WAIT = mkPath([POUR, [-14.4, 9.6], [-16.2, 9.6]]), MIX_GO = mkPath([[-16.2, 9.6], [-18.2, 9.5], [-19.5, 9], [-19.8, 7.9]]);
const YARD_IN = mkPath([[14, -13.2], [14, -11.6], [14.9, -9.6], YARD]), YARD_WAIT = mkPath([YARD, [15.4, -5], [15.4, -2.8]]), YARD_GO = mkPath([[15.4, -2.8], [15.4, -1.2], [14.9, .4], [13.6, .8]]);
const laneAt = (n, dx, dz) => into.get(key(n, dx, dz)), J1 = nodes[0], J2 = nodes[1];
const siteLane = from.get(key(J2, 0, 1)), SEE_L = from.get(key(nodes.find(n => n.x === 22), 0, 1)), HOCH_L = from.get(key(nodes.find(n => n.x === 22), 0, -1)), J3 = nodes.find(n => n.x === 22);
// Bauplätze: Jedes Bauwerk hat seinen Ort, dorthin zieht die Baustelle um. eng = nur eine Bucht, ein Laster nach dem anderen.
const bucht = (lane, x, z, sx, d) => { const p = a => a.map(([v, u]) => [x + v * sx, z + u * d]), IN = mkPath(p([[0, 0], [.2, 1.2], [2.3, 4.2], [2.7, 5.7], [2.7, 7.4]])), GO = mkPath(p([[2.7, 7.4], [2.6, 8.5], [.3, 11.3], [0, 12.6]])), S = q => d > 0 ? q - lane.z0 : lane.z0 - q, X = { lane, s: S(z), path: IN };
  return { eng: true, go: GO, dock: [x + 2.7 * sx, z + 7.4 * d], exitWood: X, exitMix: X, tuer: [x + 3.85 * sx, z + 8.5 * d], ziel: [x + 3.85 * sx, z + 6 * d], weg(c, los) { merge(c, lane, S(z + 12.6 * d), GO, null, los); } }; };
const ORTE = {
  mitte: { lot: [-14.7, 16.3], kran: [-9.8, 14.6], pile: [-10.7, 17.2], schild: [-8.9, 18], boden: [-13, 12.7, 10, 12.6], leute: [[-15, 18.8], [-9.3, 13.55], [-12.2, 13.6]], dock: DOCK, exitWood: { lane: siteLane, s: 9.4 - siteLane.z0, path: WOOD_IN }, exitMix: { lane: siteLane, s: 7.4 - siteLane.z0, path: MIX_IN }, start: () => [laneAt(J2, 0, 1), []], werft: [() => laneAt(rail, -1, 0), 13.6, YARD_GO, ['S', 'L']],
    weg(c, los) { const m = pump(c), ln = laneAt(J1, 0, -1); drive(c, m ? MIX_WAIT : WOOD_WAIT, () => merge(c, ln, ln.z0 - (m ? 7.9 : 8.9), m ? MIX_GO : WOOD_GO, [J1.arme.includes('N') ? 'S' : 'R'], los)); },
    deko(b) { zaun(b, -17, 6.65, 5, 2); zaun(b, -17, 19.1, 5, 1.75); huete(b, [[-8.4, 7.4], [-8.4, 13.5], [-17.9, 7.7], [-17.9, 13.6]]); bagger(b, -13.3, 7.65); for (let i = 0; i < 4; i++) b.add(G.cyl, 0x9fb0bd, -16.2, .24 + (i > 2 ? .4 : 0), 7.25 + (i % 3) * .46, .22, 2.2, .22, { rz: Math.PI / 2 }); b.add(G.cone, 0xb98055, -10.1, .4, 7.5, .8, .8, .6); } },
  wasser: { lot: [14.2, 15.6], kran: [17.2, 20.1], pile: [14.6, 19], schild: HAF ? [12, 12.6] : [12.6, 19.4], boden: [14.4, 16.1, 5.6, 7], leute: [[13.6, 18.2], [16.9, 17.8], [16, 18.2]], ...bucht(SEE_L, 20.8, 8.2, -1, 1), start: () => [laneAt(J3, 0, 1), []], werft: [() => laneAt(J3, 0, 1), 0, mkPath([YARD, [15.7, -6.5], [17.2, -5.5], [19.2, -5.5], [20.5, -4.9], [20.8, -3.8]]), ['S']],
    deko(b) { zaun(b, 12.8, 12.75, 2, 2.2); zaun(b, 12.8, 20.3, 2, 1.75); huete(b, [[16.6, 12.6], [18.7, 19.6]]); } },
  rand: { lot: [30, -16], kran: [27.6, -20], pile: [29.8, -19.6], schild: [32.4, -19], boden: [30, -16.4, 5.7, 8], leute: [[29, -13.1], [27.4, -18.4], [28.6, -19.2]], ...bucht(HOCH_L, 23.2, -8.2, 1, -1), start: () => [laneAt(J3, 0, -1), []],
    deko(b) { zaun(b, 28.4, -12.4, 2, 1.75); huete(b, [[27.3, -12.6], [27.3, -13.8]]); bagger(b, 31, -19.4); } } };
const WOHIN = HAF ? { haus: 'mitte', karussell: 'mitte', pirat: 'wasser', delfine: 'wasser', leuchtturm: 'wasser', windrad: 'rand' } : BER ? { huette: 'mitte', iglu: 'mitte', schneemann: 'mitte', eisbahn: 'wasser', rodelbahn: 'wasser', sternwarte: 'rand', schanze: 'rand' } : { haus: 'mitte', spielplatz: 'mitte', burg: 'mitte', schwimmbad: 'wasser', windrad: 'rand', rakete: 'rand' };
const zaun = (b, x, z, n, w) => { for (let i = 0; i < n; i++) { b.box(0xffffff, x + i * w, .25, z, w * .75, .5, .14); b.box(0xe8442e, x + i * w, .38, z + .09, w * .26, .24, .04); } };
const huete = (b, l) => { for (const [x, z] of l) { b.box(0xff8a1f, x, 0, z, .5, .08, .5); b.add(G.cone, 0xff8a1f, x, .45, z, .2, .8, .2); b.cyl(0xffffff, x, .38, z, .13, .14); } };
const bagger = (b, x, z) => { b.rbox(0x39424e, x, 0, z, 1.9, .5, 1.5, .2); b.rbox(0xffb81f, x - .1, .5, z, 1.5, .8, 1.3, .12); b.rbox(0x8ad0f0, x + .1, 1.2, z + .15, .8, .75, .8, .08); b.box(0xffb81f, x + 1.1, 1.2, z, 1.7, .26, .26, { rz: .6 }); b.box(0xffb81f, x + 2, .9, z, .24, 1.2, .24, { rz: .25 }); b.rbox(0x39424e, x + 2.1, .3, z, .6, .5, .8, .1); };
for (const k in ORTE) { const o = ORTE[k], b = new Build(), [x, z] = o.kran; o.deko(b); o.bayW = o.bayM = o.fertig = null; o.LOT = { x: o.lot[0], z: o.lot[1], w: 2, sh: -1 }; b.cyl(0x8a5530, o.schild[0], 0, o.schild[1], .12, 2.6);
  b.box(0xf2b01e, x, 0, z, 1.3, .5, 1.3); for (const [p, q] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) b.box(0xf2b01e, x + p, .5, z + q, .13, 9.4, .13); for (let y = 1; y < 9.6; y += .9) { b.box(0xf2b01e, x, y, z + .32, .75, .1, .1, { rz: y % 1.8 < .9 ? .7 : -.7 }); b.box(0xf2b01e, x + .32, y, z, .1, .1, .75, { rx: y % 1.8 < .9 ? .7 : -.7 }); }
  o.netz = b.mesh(); o.netz.visible = false; }
const erde = inst(flatQuad, colMat, 1, -9.5);
let O = ORTE.mitte, LOT = O.LOT; const bauleute = [];
const umziehen = o => { O.netz.visible = false; O = o; LOT = O.LOT; O.netz.visible = true; crane.position.set(O.kran[0], 9.9, O.kran[1]); const [x, z, w, d] = O.boden; put(erde, 0, x, 0, z, 1, 0, w, 1, d); tone(erde, 0, [.85, .675, .447]); flush(erde, 1); bauleute.forEach((p, i) => { p.q = [p.q[p.q.length - 1]]; [p.x, p.z] = O.leute[i]; }); };
const frei = art => O.eng ? !O.bayW && !O.bayM : !O[art];
// Der lange Schwertransporter folgt mit beiden Achsen der Kurve, statt um seine Mitte zu drehen: so schwenkt sein Heck nicht auf die Gegenspur
const RAILWAY = { len: RL }, FRO = {}, REA = {}, axle = (path, s, o) => { const q = clamp(s, 0, path.len); path === RAILWAY ? onRail(q, o) : onPath(path, q, o); o.x += o.dx * (s - q); o.z += o.dz * (s - q); };
const poseOn = c => { if (c.k !== 'heavy') return onPath(c.path, c.ps, c); axle(c.path, c.ps + 2, FRO); axle(c.path, c.ps - 2, REA); c.x = (FRO.x + REA.x) / 2; c.z = (FRO.z + REA.z) / 2; const l = Math.hypot(FRO.x - REA.x, FRO.z - REA.z); c.dx = (FRO.x - REA.x) / l; c.dz = (FRO.z - REA.z) / l; };
const drive = (c, path, then) => { c.path = path; c.ps = 0; c.flow = false; c.then = then; c.wait = 0; poseOn(c); };
// Einfädeln: neben der Straße warten, bis die Lücke wirklich frei ist, dann Spur kurz sperren und einbiegen
const merge = (c, lane, s, go, plan, done) => { let wait = 0; c.path = null; c.raus = go; c.tick = dt => {
  wait += dt; if (wait > 4) lane.hold = c;
  const from = s - c.len / 2 - 2.6, to = s + c.len / 2 + .9; if (lane.bar != null) return;
  for (const o of lane.cars) { const f = o.s + o.len / 2; if (f + o.v * o.v / 12 + .4 > from && o.s - o.len / 2 < to) return; }
  for (const w of ways) if (w.to === lane && w.cars.length) return;
  for (const n of nodes) for (const o of n.occ) if (o.go && o.go.to === lane && o.e !== lane) return;
  lane.bar = from; c.raus = null; if (lane.hold === c) lane.hold = null; c.tick = null; done && done();
  drive(c, go, () => { let i = lane.cars.findIndex(o => o.s < s); if (i < 0) i = lane.cars.length; c.e = lane; c.s = s; c.v = 2.5; c.plan = plan; chooseWay(c); lane.cars.splice(i, 0, c); lane.bar = null; });
  c.flow = true; }; };
const special = (k, o) => { const c = Object.assign({ k, len: LEN[k], e: null, s: 0, v: 0, col: WHITE0, wait: 0, smile: 0, hop: 0, go: null, honk: 9, x: 0, z: 0, dx: 0, dz: 1, next: null, job: true }, o); cars.push(c); return c; };
const WHITE0 = [1, 1, 1];
for (const k in ORTE) { const LOT = ORTE[k].LOT, sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(36), 3));
  LOT.shade = new T.Mesh(sg, new T.ShaderMaterial({ depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, vertexShader: 'void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(.58,.63,.81,1.); }' }));
  LOT.shade.renderOrder = -6; LOT.shade.frustumCulled = false; scene.add(LOT.shade); LOT.sh = -1; }
const BREIT = { windrad: [.55, 4], leuchtturm: [1.1, 7], rakete: [.8, 5], spielplatz: [1.9, 1], schwimmbad: [2, .8], delfine: [2, 1.6], pirat: [1.6, 2.4], karussell: [1.8, 4], huette: [2, 4], iglu: [1.8, 1.7], schneemann: [1.4, 5], eisbahn: [2.3, .5], rodelbahn: [1.7, 2], sternwarte: [1.5, 5], schanze: [1, 3.5] };
const castShade = (l, h) => { if (Math.abs(h - l.sh) < .02) return; l.sh = h; const w = l.w, pts = []; for (const a of [-w, w]) for (const b of [-w, w]) for (const y of [0, h]) pts.push(HAF ? [l.x + a + y * SUNX, l.z + b + y * SUNZ] : [Math.min(l.x + a + y * SUNX, EX - .4), Math.max(l.z + b + y * SUNZ, .4 - EZ)]);
  const q = hull(pts), a = l.shade.geometry.attributes.position; let k = 0; for (let i = 1; i < q.length - 1; i++) for (const p of [q[0], q[i + 1], q[i]]) a.setXYZ(k++, p[0], 0, p[1]); l.shade.geometry.setDrawRange(0, h > .05 ? k : 0); a.needsUpdate = true; };
let paintNeed = () => {}, showNew = () => {};
let giveClock = () => {}, giveEye = () => {};
const queue = []; let given = 0;                          // Helfer kommen in zufälliger Reihenfolge, aber jeder einmal, bevor sich einer wiederholt
let gebaut = 0; const nextHelper = () => { if (given >= nodes.length) return; given++; if (!queue.length) { queue.push('uhr', 'auge'); if (Math.random() < .5) queue.reverse(); } queue.shift() === 'uhr' ? giveClock() : giveEye(); };
const bits = Array.from({ length: 150 }, () => ({ t: 0 })); let bi = 0;
const bit = (x, y, z, vx, vy, vz, t, c, g = 9) => { bi = (bi + 1) % 150; Object.assign(bits[bi], { x, y, z, vx, vy, vz, t, c, g }); };
const CONF = [0xff5a4e, 0xffd34d, 0x3f9bf0, 0x46c07a, 0xff86b0, 0xb27be0].map(rgb), FIRE = [[1, .85, .3], [1, .55, .15], [.95, .95, .95]];

// Bauwerke: jeder Schritt braucht eine Ware, die fertigen Häuser fliegen auf ihre eigene kleine Insel
const bag = { list: [], next(all, gut) { if (!this.list.length) this.list = KIT.shuffle(all.slice()); const i = gut ? this.list.findIndex(gut) : 0; return this.list.splice(Math.max(i, 0), 1)[0]; } }, dinoBag = Object.assign({}, bag, { list: [] });
const newBau = name => { const def = KIT.types[name](), g = new T.Group(); g.position.set(LOT.x, 0, LOT.z); scene.add(g);
  const o = { name, def, g, n: 0, parts: [], steps: def.steps.map(([good, y]) => ({ good, y, st: 0, done: false })) };
  def.steps.forEach(([, y, f], i) => { if (!f) return; const b = new Build(); f(b); const q = b.geo(); q.translate(0, -y, 0); const m = new T.Mesh(q, litMat); m.position.y = y; m.visible = false; g.add(m); o.parts.push({ m, i, g: 0 }); });
  if (def.dreh) { const b = new Build(); def.dreh.f(b); const m = o.dreh = new T.Mesh(b.geo(), litMat); m.position.set(...def.dreh.at); m.visible = false; g.add(m); o.parts.push({ m, i: def.dreh.step, g: 0, all: true }); }
  o.extra = (def.extra || []).map(e => { const b = new Build(); e.f(b); const m = new T.Mesh(b.geo(), litMat); m.position.set(...e.at); m.visible = false; g.add(m); o.parts.push({ m, i: e.step, g: 0, all: true, bleibt: true }); return { m, zug: e.zug }; });
  return o; };
const wholeGeo = o => { const b = new Build(); for (const [, , f] of o.def.steps) f && f(b); for (const e of [o.def.dreh, ...(o.def.extra || [])]) if (e) { const d = new Build(), [x, y, z] = e.at; e.f(d); for (let i = 0; i < d.p.length; i += 3) b.p.push(d.p[i] + x, d.p[i + 1] + y, d.p[i + 2] + z); b.n.push(...d.n); b.c.push(...d.c); } return b.geo(); };
// Von Anfang an steht die fertige Form durchscheinend da und füllt sich Stück für Stück. Erst nur Tiefe, dann Farbe: so scheint innen nichts durcheinander.
const ghostUni = { a: { value: .4 } };
const ghostMat = [0, 1].map(k => new T.ShaderMaterial({ uniforms: ghostUni, transparent: true, depthWrite: !k, colorWrite: !!k, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3,
  vertexShader: 'attribute vec4 paint; varying vec3 vC; void main(){ vec3 n = normalize(mat3(modelMatrix)*normal); float l = .86 + .26*max(dot(n, vec3(-.441,.802,.401)),0.); vC = mix(vec3(.72,.92,1.), paint.rgb, .42)*l; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform float a; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, a); }' }));
const addGhost = o => { const q = wholeGeo(o); o.ghost = ghostMat.map((m, k) => { const g = new T.Mesh(q, m); g.renderOrder = 1 + k; o.g.add(g); return g; }); };
const dropGhost = o => { if (!o.ghost) return; for (const g of o.ghost) o.g.remove(g); o.ghost[0].geometry.dispose(); o.ghost = null; };
const pack = o => { const b = new Build(); for (const [, , f] of o.def.steps) f && f(b); for (const p of o.parts) if (p.m !== o.dreh && !p.bleibt) { o.g.remove(p.m); p.m.geometry.dispose(); } o.parts = []; for (const m of [o.dreh, ...o.extra.map(e => e.m)]) if (m) { m.visible = true; m.scale.setScalar(1); } o.g.add(new T.Mesh(b.geo(), litMat)); };   // fertig: nur noch ein Netz
const drop = o => { scene.remove(o.g); o.g.children.forEach(m => m.geometry.dispose()); };
const forced = location.hash.slice(1);
const site = { rest: 0, next: null, party: 0, t: 0, from: null, step: null, bau: null, out: null };
{ const k = CITY.bauwerke.includes(forced) ? forced : bag.next(CITY.bauwerke); umziehen(ORTE[WOHIN[k]]); site.bau = newBau(k); addGhost(site.bau); }
const yard = { truck: null, t: 0, next: 0, good: 'logs' };
const trainGood = () => { if (yard.truck && !yard.truck.load) return yard.good; const s = site.bau.steps.find(s => !s.st && GOODS[s.good].zug); return s ? s.good : pick(CITY.start); };
const PILE = () => [O.pile[0], 0, O.pile[1]];                            // hier wartet, was zu früh kommt
const dropAt = s => { const b = site.bau; return s && b.steps.indexOf(s) > b.n ? PILE() : [LOT.x, s ? s.y : 0, LOT.z]; };
const plots = (BER ? ALM.map(e => [e[0], e[1], e[2]]) : HAF ? [...EBEN.map(e => [e[0], e[1], e[2]]), [2.6, 32.6, .35], [18.8, 34.8, .35]] : [[1, -29, -2.5], [12.5, -31, 0], [24, -30, 0], [35, -28, 0], [41, 7.5, -2], [-43, 0, -1]]).map(([x, z, y]) => ({ x, z, y, bau: null, age: 0 }));
{ const b = new Build(); for (const p of plots) { if (BER) { b.add(G.cyl, 0xe4ecf6, p.x, p.y - .15, p.z, 3.4, .4, 3.2); continue; } if (HAF) { b.add(G.cyl, 0xf3dfab, p.x, p.y - .2, p.z, 3.5, .5, 3.3); if (p.y < 1) { b.add(G.cyl, 0xd9bd8a, p.x, -.1, p.z, 3.9, .4, 3.7); b.add(G.cyl, 0x7fdde0, p.x, -.32, p.z, 4.7, .4, 4.5); } continue; } b.add(G.taper, 0x9a6a48, p.x, p.y - 2.2, p.z, 3.4, 3.2, 3.2, { rx: Math.PI }); b.add(G.cyl, 0x6fbf4e, p.x, p.y - .45, p.z, 3.6, .8, 3.4); b.add(G.cyl, 0x8fd460, p.x, p.y - .04, p.z, 3.5, .06, 3.3); } b.mesh(); }
let ages = 0; const leaving = [];
const plotFor = () => { let p = plots.find(p => !p.bau); if (!p) { p = plots.reduce((a, b) => b.age < a.age ? b : a); leaving.push({ o: p.bau, t: 0, y: p.y }); } p.age = ++ages; p.bau = 'reserviert'; return p; };

// Hubschrauber: holt etwas ab und setzt es woanders wieder ab
const air = { x: 60, y: 24, z: -30, a: 0, job: null, t: 0, q: [], hold: null, f: null };
const heliM = (() => { const b = new Build(); KIT.heli(b); return b.mesh(); })(), rotorM = (() => { const b = new Build(); KIT.rotor(b); return b.mesh(); })();
const HOOK = 2.9;
const stepAir = dt => { const j = air.job; const go = (x, y, z, k) => { const u = clamp(k, 0, 1), e = u * u * (3 - 2 * u), f = air.f; const nx = f[0] + (x - f[0]) * e, nz = f[2] + (z - f[2]) * e; if (Math.hypot(nx - air.x, nz - air.z) > .01) { const w = Math.atan2(-(nz - air.z), nx - air.x), d = Math.atan2(Math.sin(w - air.a), Math.cos(w - air.a)); air.a += d * Math.min(1, dt * 5); } air.x = nx; air.z = nz; air.y = f[1] + (y - f[1]) * e; };
  const phase = () => { air.f = [air.x, air.y, air.z]; };
  if (!j) { if (air.q.length) { air.job = air.q.shift(); air.t = 0; phase(); } else if (air.f && air.x < 59) { air.t += dt; go(60, 26, -34, air.t / 3.5); } return; }
  const was = air.t; air.t += dt; const t = air.t, at = q => was < q && t >= q, A = j.a, B = j.b, h = j.h + HOOK;
  if (at(2.4) || at(3.1) || at(3.8) || at(5) || at(7.2)) phase();
  if (t < 2.4) go(A[0], A[1] + h + 5, A[2], t / 2.4);
  else if (t < 3.1) go(A[0], A[1] + h, A[2], (t - 2.4) / .7);
  else if (t < 3.8) { if (at(3.1)) { air.hold = j; j.lift && j.lift(); } go(A[0], A[1] + h + (j.low ? 5 : 8), A[2], (t - 3.1) / .7); }
  else if (t < 7.2) { if (was < 3.8) air.f = [air.x, air.y, air.z]; go(B[0], B[1] + h + (j.low ? 5 : 8), B[2], (t - 3.8) / 3.4); }
  else if (t < 8.1) go(B[0], B[1] + h, B[2], (t - 7.2) / .9);
  else { air.hold = null; j.move(B[0], B[1], B[2]); j.done && j.done(); air.job = null; air.t = 0; phase(); return; }
  if (air.hold) j.move(air.x, air.y - h, air.z); };

const finish = () => { const o = site.bau; dropGhost(o); site.party = 6; site.out = o; if (++gebaut >= 2) nextHelper(); sound('party'); for (const c of cars) { c.smile = 6; c.hop = 1; c.wait = 0; }
  if (o.def.start) { o.fly = 0; sound('start'); return; }
};
// Fertiges bleibt an seinem Ort stehen. Erst wenn der Platz wieder gebraucht wird, fliegt es auf eine der Inseln.
const abholen = q => { const p = plotFor(), o = q.fertig, l = q.LOT; q.holt = true; air.q.unshift({ plot: p, name: o.name, a: [l.x, 0, l.z], b: [p.x, p.y, p.z], h: o.def.h, lift: () => { q.fertig = null; q.holt = false; }, move: (x, y, z) => o.g.position.set(x, y, z), done: () => { p.bau = o; sound('build'); } }); };
const deliver = s => { const o = site.bau; if (!o.steps.includes(s)) return; const at = dropAt(s); s.done = true; while (o.n < o.steps.length && o.steps[o.n].done) o.n++; sound('build'); paintNeed();
  for (let i = 0; i < 14; i++) bit(at[0], at[1] + .8, at[2], (Math.random() - .5) * 6, 2 + Math.random() * 3, (Math.random() - .5) * 6, .9, GOODS[s.good].bit);
  if (o.n === o.steps.length) finish(); };
const pump = c => c.k === 'mixer' || c.k === 'tank';
const unload = (c, secs, step, end) => { let t = 0; const mx = pump(c), q = c.ort; if (q.eng) crew(c, q.tuer, [q.ziel, act(1.4, mx ? 'pull' : 'wave', Math.sign(q.dock[0] - q.tuer[0]), 0), q.tuer], true); else crew(c, mx ? [-14.2, 10.75] : [-13.4, 13.2], mx ? [[-11.2, 10.8], act(1, 'pull', 0, -1), [-14.2, 10.75]] : [[-12.4, 13.6], act(1.6, 'wave', -.5, -1), [-13.4, 13.2]], true);
  c.path = null; c.tick = dt => { t += dt; step(t, dt); if (t > secs && !c.crew) { c.tick = null; end(); q.weg(c, () => { q[mx ? 'bayM' : 'bayW'] = null; }); } }; };
const pour = c => { let hit = false; unload(c, 3, t => { const y = c.step.y; if (t < 2.4 && Math.random() < .6) { const T0 = 1, X = c.x - c.dx * 1.6, Z = c.z - c.dz * 1.6; bit(X, 1.7, Z, (LOT.x + (Math.random() - .5) * 2 - X) / T0, (y + .3 - 1.7) / T0 + 4.5 * T0, (LOT.z - Z) / T0, T0, GOODS[c.step.good].bit); } if (t > 1.4 && !hit) { hit = true; deliver(c.step); } }, () => {}); };
const craneUp = c => { site.from = c; site.step = c.step; unload(c, 3.9, t => { site.t = t * 1.3; if (site.t > .9) c.load = null; if (site.t > 4.9 && site.from === c) { site.from = null; site.t = 0; deliver(c.step); } }, () => {}); };
const order = (kind, s, exit, arrive) => { const [ln, plan] = O.start(), c = spawn(kind, ln); if (!c) return null; s.st = 1; site.rest = 1.5; return Object.assign(c, { ort: O, step: s, plan: [...plan], next: ln.S, job: true, exit, arrive, col: GOODS[s.good].col ? rgb(GOODS[s.good].col) : WHITE0 }); };
const dispatch = dt => { const o = site.bau; if ((site.rest -= dt) > 0) return; yard.next -= dt;
  o.steps.forEach((s, i) => { if (s.st || i > o.n + 2 || site.rest > 0) return; const g = GOODS[s.good];
    if (g.pump) { if (frei('bayM')) O.bayM = order(g.pump, s, O.exitMix, pour); return; }
    const early = !train.on || train.f < 8;
    if (g.zug && O.werft && !yard.truck && (early || train.good === s.good && train.logs && train.f + 2.2 < RSTOP)) { if (yard.next > 0) return; if (early) train.good = s.good; if (!train.on) train.rest = Math.min(train.rest, 2); s.st = 1; yard.good = s.good; yard.t = 0;
      const c = yard.truck = special('wood', { ort: O, load: null, step: s, exit: null, arrive: craneUp }); drive(c, YARD_IN, () => { c.ready = true; crew(c, [14.2, -6.3], [[13.2, -6.6], { until: () => c.load, a: 'wave', f: [1, -.3] }, [14.2, -6.3]], true); }); return; }
    if (frei('bayW')) { const c = order(g.schwer ? 'heavy' : 'wood', s, O.exitWood, craneUp); if (c) { c.load = s.good; O.bayW = c; } } }); };
const stepChain = dt => {
  for (const c of cars) { if (c.tick) c.tick(dt); else if (c.path) { const left = c.path.len - c.ps; c.ps += Math.min(left, (c.flow ? 3.2 : Math.min(4.4, Math.sqrt(7 * left)) + .12) * dt); poseOn(c); if (c.path.len - c.ps < .03) { const f = c.then; c.path = null; f && f(c); } } c.hop = c.e ? c.hop : Math.max(0, c.hop - dt * 2.5); }
  if (site.party > 0) { const o = site.out, top = o.def.h; site.party = Math.max(0, site.party - dt);
    if (o.fly !== undefined) { o.fly += dt; const u = Math.max(0, o.fly - 1.6); o.up = u * u * 2.6;
      if (o.up < 40) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.3; bit(LOT.x + .3, o.up + .5, LOT.z, Math.cos(a) * (u ? 1.2 : 4), u ? -5 : .6, Math.sin(a) * (u ? 1.2 : 4), .8, pick(FIRE), u ? 2 : -1); } }
    if (Math.random() < dt * 26) { const a = Math.random() * 6.3; bit(LOT.x, top + 1, LOT.z, Math.cos(a) * 4, 5 + Math.random() * 5, Math.sin(a) * 4, 2.4, pick(CONF), 5); }
    if (Math.random() < dt * 1.3) { const x = LOT.x + (Math.random() - .5) * 9, y = top + 3 + Math.random() * 3, z = LOT.z + (Math.random() - .5) * 6, k = pick(CONF); for (let i = 0; i < 18; i++) { const a = i * 2.4, u = 1 - i / 9; bit(x, y, z, Math.cos(a) * Math.sqrt(1 - u * u) * 5, u * 5, Math.sin(a) * Math.sqrt(1 - u * u) * 5, 1, k, 2); } } }
  if (site.out) { const o = site.out; if (o.fly !== undefined ? o.fly > 6 : site.party <= 0) { if (o.fly) drop(o); else { pack(o); O.fertig = o; } site.out = null; site.party = 0; site.next = bag.next(CITY.bauwerke, k => ORTE[WOHIN[k]] !== O); } return; }
  if (site.next) { const q = ORTE[WOHIN[site.next]]; if (q.fertig) { if (!q.holt) abholen(q); return; } if (q.bayW || q.bayM) return; umziehen(q); site.bau = newBau(site.next); site.next = null; addGhost(site.bau); paintNeed(); showNew(); }
  dispatch(dt);
  const c = yard.truck;
  if (c && !c.ready) yard.t = 0;
  if (c && c.ready && yard.t > 5.2 && !c.load) { c.load = yard.good; train.logs = false; yard.t = 0; sound('build'); }
  if (c && c.load && !c.crew && frei('bayW')) { O.bayW = c; const [ln, x, go, plan] = O.werft, los = () => { yard.truck = null; yard.next = .5; }; c.exit = O.exitWood;
    if (x) drive(c, YARD_WAIT, () => merge(c, ln(), ln().x0 - x, go, [...plan], los)); else merge(c, ln(), -3.8 - ln().z0, go, [...plan], los); }
};

// Naturkundemuseum: ab und zu bringt ein Schwertransport ein Dino-Skelett, ist alles voll, holt er das älteste wieder ab
const DINO_IN = mkPath([[-22.2, 7], [-22.4, 8.2], [-24.5, 11.2], [-24.9, 12.7], [-24.9, 14.4]]), DINO_GO = mkPath([[-24.9, 14.4], [-24.8, 15.5], [-22.5, 18.3], [-22.2, 19.6]]);
const southOf1 = from.get(key(J1, 0, 1));
const museum = { truck: null, rest: 30, show: [12.5, 15.2, 17.9].map(z => ({ z, x: -29.3, dino: null, age: 0 })), fly: null, n: 0 };
const stepMuseum = dt => { if (museum.truck || (museum.rest -= dt) > 0) return;
  if (!museum.show.some(s => !s.dino)) { const alt = museum.show.reduce((a, b) => b.age < a.age ? b : a); if (alt.fahrt !== undefined) { museum.rest = 1; return; } }
  const free = museum.show.find(s => !s.dino), old = museum.show.reduce((a, b) => b.age < a.age ? b : a), ln = laneAt(J1, 0, 1) || laneAt(nodes[3], -1, 0), c = spawn('heavy', ln); if (!c) return;
  const slot = museum.wahl = free || old; let d = null; if (free) { d = dinoBag.next(CITY.dinos); if (museum.show.some(s => s.dino === d)) d = CITY.dinos.find(k => !museum.show.some(s => s.dino === k)); }
  museum.truck = Object.assign(c, { load: d, plan: J1.arme.includes('N') ? [] : ['S', 'S', 'L'], next: ln.S, job: true, museum: true, col: WHITE0, exit: { lane: southOf1, s: 7 - southOf1.z0, path: DINO_IN }, arrive() { let ok = false; const T1 = [-24.9, .72, 13.8], S1 = [slot.x, 0, slot.z], kind = d || slot.dino;
    crew(c, [-26.6, 10.9], [[-26.6, 13.9], act(5, 'wave', -1, 0), [-26.6, 10.9]], true);
    air.q.push({ low: true, a: d ? T1 : S1, b: d ? S1 : T1, h: 3.4, lift() { if (d) c.load = null; else slot.dino = null; }, move(x, y, z) { museum.fly = { kind, x, y, z }; }, done() { museum.fly = null; ok = true; if (d) { slot.dino = kind; slot.age = ++museum.n; for (const p of folk) if (p.x < -25 && p.z > 9) p.q.unshift(act(3, 'cheer', -1, 0)); sound('new'); } else c.load = kind; } });
    c.tick = () => { if (ok && !c.crew) merge(c, southOf1, 19.6 - southOf1.z0, DINO_GO, null, () => { museum.truck = null; museum.wahl = null; museum.rest = d ? 45 : 8; }); }; } }); };

const balloons = inst(new Build().add(G.puff, 0xffffff, 0, 0, 0, .75, .9, .75, { tint: 1 }).geo(), litMat, 12);
const drawBau = dt => {
  const o = site.bau; let h = 0; ghostUni.a.value = .62 + Math.sin(time * 2.2) * .1;
  for (const p of o.parts) { const full = p.i < o.n; p.g += clamp((full ? 1 : 0) - p.g, -dt, dt * 1.1); p.m.visible = p.g > .01; const k = Math.max(.01, p.g + Math.sin(p.g * Math.PI) * .18); p.all ? p.m.scale.setScalar(k) : p.m.scale.set(1, k, 1); if (full) h = Math.max(h, p.g * (o.steps[p.i + 1] ? o.steps[p.i + 1].y : o.def.h) || .2); }
  if (o.fly !== undefined && o.dreh) { o.dreh.position.y = o.def.dreh.at[1] + (o.up || 0); o.dreh.visible = o.up < 70; if (o.fly > 4.5) for (const p of o.parts) if (p.m !== o.dreh) p.m.scale.y = Math.max(.01, (6 - o.fly) / 1.5); }
  for (const k in ORTE) { const q = ORTE[k]; const b = q.fertig || (q === O ? o : null), [w, hoch] = b && BREIT[b.name] || [2, 7]; q.LOT.w = w; castShade(q.LOT, b ? Math.min(q.fertig ? b.def.h : h, hoch) : 0); }
  o.steps.forEach((s, i) => { if (s.done && i > o.n && GOODS[s.good].f) cargoPut(s.good, O.pile[0], .05, O.pile[1], 0, 1); });
  const turn = b => { if (b) for (const e of b.extra) e.zug(e.m, time); if (b && b.name === 'delfine') { b.dreh.position.y = 1.4 + Math.sin(time * 2.6) * .3; } if (b && b.dreh && b.def.dreh.v) { if (b.def.dreh.y) b.dreh.rotation.y = time * b.def.dreh.v; else b.dreh.rotation.z = -time * b.def.dreh.v; } };
  for (const p of plots) if (p.bau && p.bau.g) turn(p.bau); for (const k in ORTE) turn(ORTE[k].fertig); if (site.out === o || air.job) turn(o);
  let nb = 0; for (let i = leaving.length; i--;) { const l = leaving[i]; l.t += dt; const y = l.y + l.t * l.t * 1.1; l.o.g.position.y = y; for (let k = 0; k < 6; k++) { put(balloons, nb, l.o.g.position.x + Math.cos(k * 1.05) * 1.1, y + l.o.def.h + 1.6 + (k % 2) * .8, l.o.g.position.z + Math.sin(k * 1.05) * 1.1); tone(balloons, nb++, CONF[k]); } if (l.t > 7) { drop(l.o); leaving.splice(i, 1); } if (nb > 6) break; } flush(balloons, nb);
  museum.show.forEach((s, i) => { if (!s.dino) return; if (!HAF) return cargoPut(s.dino, s.x, .02, s.z, 1, 0); const b = bootOrt(s, i); cargoPut(s.dino, b.x, -.15 + Math.sin(time * 1.4 + s.z) * .06, b.z, Math.cos(b.a), Math.sin(b.a)); }); if (museum.fly) cargoPut(museum.fly.kind, museum.fly.x, museum.fly.y, museum.fly.z, 1, 0);
  heliM.visible = rotorM.visible = air.x < 59; heliM.position.set(air.x, air.y, air.z); heliM.rotation.y = air.a; rotorM.position.set(air.x + .1 * Math.cos(air.a), air.y + 1.32, air.z - .1 * Math.sin(air.a)); rotorM.rotation.y = time * 17;
};
/* ---------- Männchen ---------- */
const folk = [];
const SKIN = [0xf6c9a4, 0xd9a077, 0x9c6a48, 0xffdcc0].map(rgb), HAIR = [0x3a2a20, 0x8a5530, 0xe0b04a, 0x2b2b33, 0xc4552d].map(rgb), PANTS = [0x2f4a73, 0x4d5564, 0x7a5a3c, 0x2f7f6a].map(rgb), HELM = rgb(0xffc21a), VEST = rgb(0xff8a1f);
const mix = (a, b, t) => a + (b - a) * (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const act = (t, a, fx, fz) => ({ t, a, f: [fx, fz] });
// q = Arbeitsliste: [x, z] gehen, {t|until, a, f} etwas tun, Funktion ausführen
const person = (x, z, q, o) => { const p = Object.assign({ x, z, y: 0, dx: 0, dz: 1, q, ph: Math.random() * 6, a: 'idle', k: .92, shirt: pick(PAINT), skin: pick(SKIN), hair: pick(HAIR), pants: pick(PANTS), item: null, ride: -1 }, BER ? { helm: true, helmF: pick(PAINT) } : null, o); folk.push(p); return p; };
const gone = p => { p.out = true; };
const turnTo = (p, x, z, dt) => { const l = Math.hypot(x, z) || 1, k = Math.min(1, dt * 9); p.dx += (x / l - p.dx) * k; p.dz += (z / l - p.dz) * k; const m = Math.hypot(p.dx, p.dz) || 1; p.dx /= m; p.dz /= m; };
const crew = (c, door, jobs, worker) => { c.crew = (c.crew || 0) + 1; return person(door[0], door[1], [...jobs, p => { c.crew--; gone(p); }], worker ? { helm: true, helmF: HELM, shirt: VEST } : {}); };
const stepFolk = dt => {
  for (const p of folk) { let w = p.q[0]; p.a = 'idle';
    while (typeof w === 'function') { p.q.shift(); w(p); w = p.q[0]; }
    if (!w || p.out) continue;
    if (Array.isArray(w)) { const x = w[0] - p.x, z = w[1] - p.z, l = Math.hypot(x, z), st = 2.1 * dt; p.a = 'walk'; p.ph += dt * 9; if (l <= st) { p.x = w[0]; p.z = w[1]; p.q.shift(); } else { p.x += x / l * st; p.z += z / l * st; turnTo(p, x, z, dt); } }
    else if (w.ride) {                                     // Riesenrad: unten ein-, nach einer Runde wieder aussteigen
      if (p.ride < 0) { turnTo(p, 0, -1, dt); for (let i = 0; i < 8; i++) { const a = (time * .16 + i * Math.PI / 4 + Math.PI / 2) % 6.2832; if ((a < .08 || a > 6.2) && !folk.some(o => o.ride === i && o !== p && o.party !== p.party)) { p.ride = i; p.left = 6.2832 / .16; } } }
      else if ((p.left -= dt) < 0) { p.ride = -1; p.y = 0; p.x = 2 + (p.k < .8 ? .4 : -.3); p.z = 14.3; p.q.shift(); } }
    else { p.a = w.a; if (w.f) turnTo(p, w.f[0], w.f[1], dt); if (w.until ? w.until(p) : (w.t -= dt) < 0) p.q.shift(); } }
  for (let i = folk.length; i--;) if (folk[i].out) folk.splice(i, 1);
};
// Parkbuchten: Riesenrad, Bahnhof, Wohnhaus
const northOf = n => from.get(key(n, 0, -1)), southUp = n => laneAt(n, 0, -1);
const bays = [
  { lane: southUp(J2), p: .6, at: 17.5, to: 9.2, in: [[-3.8, 17.5], [-3.6, 16.4], [-1.9, 15], [-1.5, 13.2]], go: [[-1.5, 13.2], [-1.7, 12.2], [-3.5, 10.6], [-3.8, 9.2]],
    visit(c) { const party = c, ice = p => { p.item = pick([rgb(0xff86b0), rgb(0xfff1d6), rgb(0x8a5530)]); }; for (const [k, o] of [[.92, 0], [.62, .7]]) Object.assign(crew(c, [-.4, 13.6 + o], [[.2, 14.9 + o * .4], [2 - .3 + o, 14.5], { ride: 1 }, [1 + o, 14.9], [.3, 14.2], [.2, 10.4], [-.9 + o * 1.3, 9.75], act(1.6, 'pull', 0, -1), ice, act(2.5, 'idle', .5, 1), [.1, 11], [-.4, 12.8 + o]]), { k, party }); } },
  { lane: northOf(J2), p: .75, at: -7, to: -15.2, in: [[-3.8, -7], [-3.6, -8], [-1.9, -9.6], [-1.5, -11.2]], go: [[-1.5, -11.2], [-1.7, -12.2], [-3.5, -13.9], [-3.8, -15.2]],
    visit(c) { c.crew = 1; c.taxi = true; traveller([[-.4, -11.6], [.3, -10.5], [5.4, -10.3]], [-.4, -11.6]); } },
  { lane: southUp(J3), p: .6, at: 17, to: 8, in: [[23.2, 17], [23.4, 15.9], [25.2, 13.9], [25.6, 12]], go: [[25.6, 12], [25.4, 11.1], [23.6, 9.4], [23.2, 8]],
    visit(c) { const q = []; for (const [x, z] of [[27.5, 13.2], [29.5, 13.2], [31.4, 13.2]]) q.push([x, z], act(2, 'hammer', 0, 1)); crew(c, [26.7, 12.2], [...q, p => { p.item = rgb(0xe8442e); }, [29, 12.2], [26.7, 12.2]]); } }
];
if (BER) { bays[0].visit = c => { for (const [k, o] of [[.92, 0], [.62, .7]]) Object.assign(crew(c, [-.4, 13.6 + o], [[.2, 12 + o * .4], [-.9 + o * 1.3, 9.75], act(1.6, 'pull', 0, -1), p => { p.item = rgb(0xe8442e); }, [.3, 11.4 + o * .5], act(6, k < .8 ? 'cheer' : 'idle', 1, -.8), [.2, 12.4 + o], [-.4, 12.8 + o]]), { k }); };
  bays[2].visit = c => { const q = []; for (const x of [28, 29.4, 30.8]) q.push([x, 13.4], act(2.2, 'pull', 0, 1)); for (const [k, o] of [[.92, 0], [.62, .6]]) Object.assign(crew(c, [26.7, 12.2 + o * .5], [...q.map(w => Array.isArray(w) ? [w[0] - o, w[1]] : { ...w }), [26.7, 12.2 + o * .5]]), { k }); }; }
if (HAF) { bays.splice(1, 1); bays[0].visit = c => { for (const [k, o] of [[.92, 0], [.62, .7]]) Object.assign(crew(c, [-.4, 13.6 + o], [[.6, 12.4 + o], [1.1, 10.2], [-.9 + o * 1.3, 9.75], act(1.6, 'pull', 0, -1), p => { p.item = pick([rgb(0xff86b0), rgb(0xfff1d6)]); }, [1.8, 12.6 + o], [2.2, 15.3 + o * .5], act(9, k < .8 ? 'cheer' : 'idle', 1, 0), [.6, 14 + o], [-.4, 12.8 + o]]), { k }); }; }
for (const b of bays) { b.car = null; b.inP = mkPath(b.in); b.goP = mkPath(b.go); }
const tryPark = c => { if (c.job || c.parked || c.k !== 'car' && c.k !== 'van') return; for (const b of bays) if (b.lane === c.e && !b.car && Math.random() < b.p) { const at = b.lane.z0 - b.at; if (c.s > at - 1) return; b.car = c; c.parked = true;
  c.exit = { lane: b.lane, s: at, path: b.inP }; c.arrive = () => { b.visit(c); c.tick = () => { if (!c.crew) merge(c, b.lane, b.lane.z0 - b.to, b.goP, null, () => { b.car = null; }); }; }; } };
// Bahnhof
const onStop = () => train.on && train.served && train.board > 0;
let slot = 0;
const traveller = (way, start) => { const z = -12.3 + (slot = (slot + 1) % 5) * .95; person(start[0], start[1], [...way.slice(1), [6.45, z], { until: onStop, a: 'idle', f: [1, 0] }, p => { p.rail = true; }, act(1.4, 'idle', 1, 0), [6.9, -11.2], [7.9, -11.2], gone], { item: rgb(0xb5533c) }); };
const callFolk = () => { for (let i = 0; i < 2; i++) if (folk.length < 24) traveller([[4.7, -6.4], [5.3 + i * .4, -6.4 - i * .5]], [4.7, -6.4 - i * .3]); };
const alight = () => { const taxi = cars.find(c => c.taxi); for (let i = 0; i < 2; i++) { const p = person(7.8, -7.9 - i * 3.6, [act(.01 + i * .5, 'idle', -1, 0), [6.4, -7.9 - i * 3.6], p => { p.rail = false; }], { rail: true, item: rgb(0x3f7fb5) });
  if (taxi && !i) { taxi.taxi = false; p.q.push([5.6, -10.2], [.3, -10.4], [-.4, -11.3], q => { taxi.crew = 0; gone(q); }); } else p.q.push([5.9, -6.4], [4.7, -6.4], gone); } };
// Feste Arbeiter: zwei auf der Baustelle, einer am Sägewerk
const loopWork = make => p => { p.q.push(...make(p), loopWork(make)); };
bauleute.push(person(-15, 18.8, [loopWork(() => { const [x, z] = O.leute[0]; return [[x - .8 + Math.random() * 1.8, z], act(2.5 + Math.random() * 2, 'hammer', 0, Math.sign(LOT.z - z))]; })], { helm: true, helmF: HELM, shirt: VEST, worker: true }),
  person(-11, 13.7, [loopWork(() => [O.leute[1], act(1.5, 'idle', LOT.x - O.leute[1][0], LOT.z - O.leute[1][1]), O.leute[2], O.bayW ? act(2, 'wave', O.dock[0] - O.leute[2][0], O.dock[1] - O.leute[2][1]) : act(2, 'hammer', LOT.x - O.leute[2][0], LOT.z - O.leute[2][1])])], { helm: true, helmF: HELM, shirt: VEST, worker: true }));
umziehen(O);
for (const [x, o] of [[-26.8, 0], [-27, 1]]) person(x, 14, [loopWork(() => { const z = pick([11.2, 13.85, 16.55, 19.1]) + o * .3; return [[x, z], [-28 - Math.random() * 2, z], act(3 + Math.random() * 3, Math.random() < .3 ? 'wave' : 'idle', 0, z > 19 ? -1 : 1), [x, z]]; })], { k: o ? .66 : .92 });   // Museumsbesucher
person(11.7, -8.8, [loopWork(() => [[11.7, -8.9], act(1, 'pull', 0, -1), p => { p.item = rgb(0xf2d3a0); }, [11.6, -5.8], act(1, 'pull', 0, 1), p => { p.item = null; }])], { shirt: rgb(0xe8442e), helm: true, helmF: HELM, worker: true });
if (BER) for (let i = 0; i < 3; i++) person(14.7 + 1.9, 9.1, [loopWork(() => { const d = i === 1 ? -1 : 1, w = [1.9, 1.3, 2.2][i]; return Array.from({ length: 10 }, (_, k) => { const a = d * k * .6283 + i * 2; return [14.7 + Math.cos(a) * w, 9.1 + Math.sin(a) * w]; }); })], { k: i ? .66 : .9 });   // Schlittschuhläufer auf dem See


/* ---------- Leben an fertigen Bauwerken ----------
   Jede Szene nennt ihre Leute. f(p, t) setzt Ort (Mitte des Bauwerks = 0/0), Blickrichtung und Haltung aus der Uhrzeit, darum kann nichts hängen bleiben. */
const ort = (p, x, y, z, dx, dz, a = 'idle') => { p.lx = x; p.y = y; p.lz = z; const l = Math.hypot(dx, dz) || 1; p.dx = dx / l; p.dz = dz / l; p.a = a; };
const rundweg = (p, pts, t, tempo = 1.7) => { let L = 0; const n = pts.length, d = pts.map((a, i) => { const b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) + .001; L += l; return l; }); let s = t * tempo % L; for (let i = 0; i < n; i++) { if (s < d[i]) { const a = pts[i], b = pts[(i + 1) % n], k = s / d[i]; p.ph = t * 9; return ort(p, a[0] + (b[0] - a[0]) * k, .1, a[1] + (b[1] - a[1]) * k, b[0] - a[0], b[1] - a[1], 'walk'); } s -= d[i]; } };
const zwischen = (t, a, b) => clamp((t - a) / (b - a), 0, 1), KIND = { k: .66 }, GROSS = { k: .92 };
const platsch = (p, x, y, z) => { for (let i = 0; i < 7; i++) { const a = i * .9; bit(p.haus.g.position.x + x, p.haus.g.position.y + y, p.haus.g.position.z + z, Math.cos(a) * 1.5, 2.4, Math.sin(a) * 1.5, .5, [.75, .93, 1]); } };
const SZENEN = {
  spielplatz: [
    ...[0, 3.6].map(o => [KIND, (p, t) => { t = (t + o) % 7.2;                                                       // Leiter hoch, rutschen, zurücklaufen
      if (t < 1.6) ort(p, -1.2, .1 + 1.4 * t / 1.6, .42, 0, -1, 'pull'); else if (t < 2.4) { const k = zwischen(t, 1.6, 2.4); ort(p, -1.2 + .8 * k, 1.5, .1 - .9 * k, .7, -.7, 'walk'); p.ph = t * 9; }
      else if (t < 3.4) { const k = zwischen(t, 2.4, 3.4) ** 1.5; ort(p, -.4 + 2.5 * k, 1.12 - 1.3 * k, -.8, 1, 0, 'sitz'); p.jubel = 1; } else { p.jubel = 0; const k = zwischen(t, 3.4, 7.2), A = [[2.1, -.8], [2.3, .35], [-1.2, .5]]; p.ph = t * 9; if (k < .25) ort(p, 2.1 + .2 * k * 4, .1, -.8 + 1.15 * k * 4, .2, 1, 'walk'); else { const u = (k - .25) / .75; ort(p, 2.3 - 3.5 * u, .1, .35 + .1 * u, -1, 0, 'walk'); } } }]),
    ...[0, 1].map(i => [KIND, (p, t) => { const a = KIT.schaukel(t, i); ort(p, i ? 1 : -.7, 2.35 - 1.6 * Math.cos(a) - .42, 1.3 + 1.6 * Math.sin(a), 0, 1, 'sitz'); }]),
    [GROSS, (p, t) => ort(p, -2, .1, 2.6, .8, -.6, t % 9 < 3 ? 'wave' : 'idle')]],
  haus: [[GROSS, (p, t) => { t %= 16; if (t < 5) rundweg(p, [[-.8, 1.9], [-.8, 2.7], [1.9, 2.9], [2.3, 2.5]], t, .9); else ort(p, .9, 0, 2.7, -.3, 1, t < 9 ? 'wave' : 'idle'); }], [KIND, (p, t) => rundweg(p, [[-1.6, 2.4], [1.6, 2.4], [2.4, 1.8], [2.4, -1.4], [2.4, 2.6], [-1.4, 2.9]], t, 1.9)], [KIND, (p, t) => rundweg(p, [[-1.6, 2.4], [1.6, 2.4], [2.4, 1.8], [2.4, -1.4], [2.4, 2.6], [-1.4, 2.9]], t - .8, 1.9)]],
  burg: [[{ k: .8, helm: true, helmF: [.62, .67, .73], shirt: rgb(0x3f7fb5) }, (p, t) => { rundweg(p, [[-1.2, 1.7], [1.2, 1.7]], t, .8); p.y = 1.95; }], [{ k: .8, helm: true, helmF: [.62, .67, .73], shirt: rgb(0x3f7fb5) }, (p, t) => { rundweg(p, [[1.9, -1.1], [1.9, 1.1]], t, .7); p.y = 1.95; }],
    [{ k: .86, helm: true, helmF: [1, .77, .19], shirt: rgb(0xe8442e) }, (p, t) => ort(p, .45, 3.82, .05, .2, 1, t % 8 < 4 ? 'wave' : 'idle')], ...[0, 1].map(i => [KIND, (p, t) => { t = (t + i) % 14; t < 7 ? ort(p, -.5 + i, .1, 2.75 + i * .2, 0, -1, t < 4 ? 'cheer' : 'wave') : rundweg(p, [[-.5 + i, 2.75], [2.3, 2.8], [-2.3, 2.8]], t - 7, 1.9); }])],
  schwimmbad: [[KIND, (p, t) => { const v = p.vor || 0; t %= 5.5; p.vor = t;                                             // Sprungbrett
      if (t < 1.5) { ort(p, -.4, 2.18, -1.6 + t * .75, 0, 1, 'walk'); p.ph = t * 9; } else if (t < 2) ort(p, -.4, 2.18, -.45, 0, 1, 'cheer'); else if (t < 2.9) { const k = (t - 2) / .9; ort(p, -.4, 2.18 + 1.6 * k - 3.9 * k * k, -.45 + 1.1 * k, 0, 1, 'cheer'); } else { if (v < 2.9 && v > 0) platsch(p, -.4, .6, .7); ort(p, -.4 - 1.1 * zwischen(t, 2.9, 5), -.08 + Math.sin(t * 4) * .05, .7, -1, 0, 'pull'); } }],
    [KIND, (p, t) => { const v = p.vor || 0; t %= 6; p.vor = t; if (t < 1) ort(p, 1.75, 1.15, .5, -1, 0, 'cheer'); else if (t < 1.8) { const k = t - 1; ort(p, 1.75 - 1.9 * k, 1.1 - 1.4 * k, .5, -1, 0, 'sitz'); } else { if (v < 1.8 && v > 0) platsch(p, .3, .6, .5); const a = (t - 1.8) * 1.4; ort(p, -.2 + Math.cos(a) * .5, -.08, .3 + Math.sin(a) * .6, -Math.sin(a), Math.cos(a), 'pull'); } }],
    [KIND, (p, t) => { const a = t * .7; ort(p, -.6 + Math.cos(a) * .9, -.1 + Math.sin(t * 3) * .04, .1 + Math.sin(a) * .75, -Math.sin(a), Math.cos(a), 'pull'); }], [GROSS, (p, t) => ort(p, 2, .1, 1.5, -1, -.3, t % 7 < 2 ? 'wave' : 'idle')]],
  leuchtturm: [[{ k: .7, helm: true, helmF: rgb(0x17324d) }, (p, t) => { const a = Math.sin(t * .35) * 1.6 + 1.2; ort(p, Math.cos(a) * .92, 6.95, Math.sin(a) * .92, Math.cos(a), Math.sin(a), t % 9 < 4 ? 'wave' : 'idle'); }], [GROSS, (p, t) => ort(p, -.9, 0, 2.5, .3, -1, t % 9 < 4 ? 'wave' : 'idle')], [KIND, (p, t) => rundweg(p, [[-.3, 2.5], [1.6, 2.2], [2.5, .2], [1.7, 2.3]], t, 1.8)]],
  pirat: [[{ k: .72, helm: true, helmF: [.17, .18, .23], shirt: rgb(0xe8442e) }, (p, t) => ort(p, -1.5, 2.08, .3, .5, 1, t % 8 < 4 ? 'wave' : 'idle')], [KIND, (p, t) => { rundweg(p, [[-.3, .55], [1.3, .55], [1.3, -.5], [-.3, -.5]], t, 1.5); p.y = 1.25; }], [KIND, (p, t) => { rundweg(p, [[-.3, .55], [1.3, .55], [1.3, -.5], [-.3, -.5]], t + 1.2, 1.5); p.y = 1.25; }], [KIND, (p, t) => ort(p, .7, .1, 1.75, 1, -.1, 'hammer')]],
  delfine: [[{ k: .86, shirt: rgb(0xffc531) }, (p, t) => ort(p, 0, .24, -1.95, 0, 1, t % 5 < 2.5 ? 'cheer' : 'pull')], ...[[-1.5, .66], [-.5, .92], [.5, .66], [1.5, .66]].map(([x, k], i) => [{ k }, (p, t) => ort(p, x, 0, 2.7 + Math.abs(x) * -.2, 0, -1, (t + i * 1.3) % 5 < 2.4 ? 'cheer' : 'idle')])],
  karussell: [...[0, 1, 3].map(i => [{ k: .55 }, (p, t) => { const w = t * .8, a = i * 1.2566, x = Math.cos(a) * 1.3, z = Math.sin(a) * 1.25, h = -a - Math.PI / 2 + w; ort(p, x * Math.cos(w) + z * Math.sin(w), .62 + (i % 2) * .25 + .28, -x * Math.sin(w) + z * Math.cos(w), Math.cos(h), -Math.sin(h), 'sitz'); }]), [GROSS, (p, t) => ort(p, -1.2, 0, 2.7, .4, -1, t % 6 < 3 ? 'wave' : 'idle')]],
  windrad: [[KIND, (p, t) => rundweg(p, [[-1.4, 1.6], [1.4, 1.8], [1.9, .2], [1.2, -1.6], [-1.6, -1.2]], t, 2)], [GROSS, (p, t) => ort(p, -1.9, 0, 1.6, .7, -.7, t % 8 < 3 ? 'wave' : 'idle')]]
};
Object.assign(SZENEN, {
  huette: [[GROSS, (p, t) => { ort(p, -1.4, .1, 2.35, .3, 1, t % 9 < 4 ? 'wave' : 'idle'); p.item = [.91, .27, .18]; }], [{ k: .86 }, (p, t) => ort(p, .9, 1.62, 1.9, .2, 1, t % 7 < 3 ? 'wave' : 'idle')], [KIND, (p, t) => rundweg(p, [[-1.8, 2.7], [2.5, 2.7], [2.6, -1.6], [2.6, 2.4], [0, 2.9]], t, 1.8)], [KIND, (p, t) => rundweg(p, [[-1.8, 2.7], [2.5, 2.7], [2.6, -1.6], [2.6, 2.4], [0, 2.9]], t - .7, 1.8)]],
  iglu: [[KIND, (p, t) => { t %= 12; if (t < 3) ort(p, .1, .1, 2.6 - 1.7 * zwischen(t, 0, 2.6), 0, -1, 'walk'), p.ph = t * 9; else if (t < 5) ort(p, .1, .1, -.4, 0, 1); else if (t < 8) ort(p, .1, .1, .9 + 1.7 * zwischen(t, 5, 8), 0, 1, 'walk'), p.ph = t * 9; else ort(p, .1, .1, 2.6, .3, 1, 'cheer'); }],
    ...[0, 1].map(i => [KIND, (p, t) => { const q = (t + i * 1.5) % 3; ort(p, i ? 2.3 : -1.9, .1, 2.2, i ? -1 : 1, 0, q < 1 ? 'pull' : 'cheer'); if (q < p.wurf) { const s = i ? -1 : 1, b = p.haus.g.position; bit(b.x + (i ? 2 : -1.6), b.y + 1.1, b.z + 2.2, s * 3.6, 3.4, 0, .85, [1, 1, 1], 8); } p.wurf = q; }]), [GROSS, (p, t) => ort(p, -2.2, .1, 1.2, .5, 1, t % 9 < 3 ? 'wave' : 'idle')]],
  schneemann: [...[0, 1, 2].map(i => [KIND, (p, t) => { t = (t + i * .5) % 15; if (t < 9) { const a = t * .7 + i * .6; p.ph = t * 9; ort(p, Math.cos(a) * 2.3, .1, Math.sin(a) * 2.1, -Math.sin(a), Math.cos(a), 'walk'); } else { const a = 1.57 + (i - 1) * .55; ort(p, Math.cos(a) * 2.4, .1, Math.sin(a) * 2.5, -Math.cos(a), -Math.sin(a), 'cheer'); } }]), [GROSS, (p, t) => ort(p, 2.3, .1, 2.2, -.8, -.6, t % 9 < 3 ? 'wave' : 'idle')]],
  eisbahn: [...[0, 1, 2, 3].map(i => [i === 3 ? { k: .9 } : KIND, (p, t) => { const a = (t * [.75, .75, -.6, .5][i] + [0, .5, 2, 4][i]), w = [1.6, 1.6, 1.1, 1.35][i], d = i === 2 ? -1 : 1; p.ph = t * 5; ort(p, Math.cos(a) * w, .3, Math.sin(a) * w * .84 + .05, -Math.sin(a) * d, Math.cos(a) * d * .84, t % 11 < 2 && i < 2 ? 'cheer' : 'walk'); }]), [GROSS, (p, t) => ort(p, -.4, .1, 2.65, .1, -1, t % 8 < 3 ? 'wave' : 'idle')]],
  rodelbahn: [...[0, 3, 6].map(o => [KIND, (p, t) => { t = (t + o) % 9;
      if (t < 2) { ort(p, -2, .1 + 2.3 * t / 2, .95, 0, -1, 'pull'); p.item = null; } else if (t < 3) { const k = zwischen(t, 2, 3); p.ph = t * 9; ort(p, -2 + .7 * k, 2.4, .9 - .9 * k, .6, -.8, 'walk'); }
      else if (t < 4.6) { const k = zwischen(t, 3, 4.6) ** 1.6; ort(p, -1.3 + 3.5 * k, 2.15 - 2.2 * k, 0, 1, 0, 'sitz'); p.jubel = 1; } else { p.jubel = 0; const k = zwischen(t, 4.6, 9); p.ph = t * 9; k < .3 ? ort(p, 2.2, .1, 1.7 * k / .3, 0, 1, 'walk') : ort(p, 2.2 - 4.2 * (k - .3) / .7, .1, 1.7 - .6 * (k - .3) / .7, -1, 0, 'walk'); } }]), [GROSS, (p, t) => ort(p, 1.6, .1, 2.4, .2, -1, t % 6 < 3 ? 'cheer' : 'idle')]],
  sternwarte: [[{ k: .86, shirt: rgb(0x6a3fb0) }, (p, t) => { const a = Math.sin(t * .3) * .9 + 1.2; ort(p, Math.cos(a) * 1.75, 3.62, Math.sin(a) * 1.75, Math.cos(a), Math.sin(a), t % 9 < 4 ? 'wave' : 'idle'); }], [GROSS, (p, t) => ort(p, -1.5, .1, 2.3, .4, 1, t % 8 < 3 ? 'wave' : 'idle')], [KIND, (p, t) => rundweg(p, [[-.6, 2.3], [1.7, 2.1], [2.3, .4], [1.8, 2.3]], t, 1.7)]],
  schanze: [...[0, 4].map(o => [{ k: .8 }, (p, t) => { t = (t + o) % 8;
      if (t < 2) { ort(p, -2.25, .2 + 4.4 * t / 2, .5, 0, -1, 'pull'); } else if (t < 2.6) ort(p, -1.9, 4.75, 0, 1, 0, 'idle'); else if (t < 3.8) { const k = zwischen(t, 2.6, 3.8) ** 1.7; ort(p, -1.9 + 2.6 * k, 4.75 - 2.95 * k, 0, 1, 0, 'sitz'); }
      else if (t < 5) { const k = zwischen(t, 3.8, 5); ort(p, .7 + 1.5 * k, 1.8 + 2.4 * k - 3.9 * k * k, .6 * k, 1, .3, 'cheer'); } else { const k = zwischen(t, 5, 8); p.ph = t * 9; k < .25 ? ort(p, 2.2, .2, .6 + 5.6 * k, 0, 1, 'walk') : ort(p, 2.2 - 4.45 * (k - .25) / .75, .2, 2 - 1.5 * (k - .25) / .75, -1, -.3, 'walk'); } }]), [GROSS, (p, t) => ort(p, .4, .1, 2.3, .6, -.7, t % 4 < 2.2 ? 'cheer' : 'idle')]]
});
const beleben = o => { for (const [wie, f] of SZENEN[o.name] || []) person(o.g.position.x, o.g.position.z, [], { ...wie, haus: o, szene: f, off: Math.random() * .01, lx: 0, lz: 0, sicher: true }); };
const stepLeben = dt => { for (const p of folk) if (p.haus) { const da = Object.values(ORTE).find(q => q.fertig === p.haus); if (!da || da.holt && air.job && air.job.name === p.haus.name && air.t > 1.6) p.out = true; }
  for (const k in ORTE) { const q = ORTE[k], o = q.fertig; if (!o) continue; if (!o.lebt) { o.lebt = true; if (o.extra) beleben(o); } if ((o.name === 'haus' || o.name === 'huette') && (o.rauch = (o.rauch || 0) - dt) < 0) { o.rauch = 1.1; puffs[pi = (pi + 1) % 22] = { t: 0, x: q.LOT.x + (o.name === 'haus' ? -.9 : 1.1), y: 5.6, z: q.LOT.z - .4 }; } } };
// Yachthafen: ab und zu läuft ein Boot aus, dreht draußen eine Runde und legt wieder an
const FAHRT = HAF && museum.show.map(s => mkPath([[-33.4, s.z], [-38, s.z - .8], [-42, 11.5], [-45, 9.4], [-46.4, 12], [-43, 17], [-36, 23.5], [-28, 30], [-18, 33.5], [-9, 33.8], [-4, 32.2], [-.7, 29.5], [2.5, 26.2], [3.5, 23.6], [5, 24.4], [4, 25.9], [2, 27.4], [-.5, 29.2], [-4, 32.6], [-12, 35], [-24, 33], [-34, 27], [-38, 21], [-37, s.z + 2.2], [-36.6, s.z + .4], [-33.4, s.z]])), segeln = { rest: 4 };
const stepBoote = dt => { if (!HAF) return; let los = false; for (const s of museum.show) if (s.fahrt !== undefined) { los = true; if ((s.fahrt += dt * (s.dino === 'motorboot' ? 1.35 : 1)) > 7 + FAHRT[museum.show.indexOf(s)].len / 4) { s.fahrt = undefined; segeln.rest = 5 + Math.random() * 6; } }
  if (!los && (segeln.rest -= dt) < 0) { const frei = museum.show.filter(s => s.dino && s !== museum.wahl); if (frei.length) pick(frei).fahrt = 0; else segeln.rest = 3; } };
const BOOT = {}, bootOrt = (s, i) => { const t = s.fahrt, P = FAHRT[i], L = P.len / 4; BOOT.x = s.x; BOOT.z = s.z; BOOT.a = 0; if (t === undefined) return BOOT;
  if (t < 2.4) BOOT.x = mix(s.x, -33.4, t / 2.4); else if (t < 3.9) { BOOT.x = -33.4; BOOT.a = mix(0, Math.PI, (t - 2.4) / 1.5); } else if (t < 3.9 + L) { onPath(P, (t - 3.9) * 4, BOOT); BOOT.a = Math.atan2(-BOOT.dz, BOOT.dx); } else BOOT.x = mix(-33.4, s.x, (t - 3.9 - L) / 2.4); return BOOT; };

/* ---------- Ton ---------- */
const beep = (f, t0, d, type = 'sine', g = .12, f2 = f) => { const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .015); a.gain.setValueAtTime(g, t + d * .6); a.gain.linearRampToValueAtTime(0, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d + .02); };
const sound = k => {
  if (!ac || !loud || ac.state !== 'running') return;
  if (k === 'tap') { beep(520, 0, .07, 'triangle', .16); beep(780, .07, .1, 'triangle', .16); }
  if (k === 'honk') { const f = 300 + Math.random() * 160; beep(f, 0, .13, 'square', .025); beep(f, .19, .2, 'square', .025); }
  if (k === 'whistle') for (const f of [587, 740, 880]) { beep(f, 0, .3, 'triangle', .05); beep(f, .4, .8, 'triangle', .05, f * .96); }
  if (k[0] === 'n' && k[1] > 0) beep(440 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][k[1] - 1] / 12), 0, .12, 'triangle', .1);
  if (k === 'horn') for (const f of [98, 147, 196]) beep(f, 0, 1.1, 'triangle', .09, f * .98);
  if (k === 'tick') beep(1250, 0, .05, 'triangle', .07);
  if (k === 'new') [659, 880, 1175].forEach((f, i) => beep(f, i * .13, .2, 'triangle', .13));
  if (k === 'build') { beep(180, 0, .09, 'triangle', .2, 120); beep(240, .12, .1, 'triangle', .16, 160); }
  if (k === 'start') for (let i = 0; i < 9; i++) beep(70 + i * 22, i * .16, .3, 'sawtooth', .07);
  if (k === 'party') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, i * .16, i === 5 ? .7 : .15, 'triangle', .14));
  if (k === 'siren') for (let i = 0; i < 4; i++) { beep(440, i * .7, .35, 'triangle', .07); beep(587, i * .7 + .35, .35, 'triangle', .07); }
};
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } };

/* ---------- Kamera und Finger ---------- */
const view = { x: 0, z: 0, d: 100, fit: 100, px: 1 };
const FX = Math.sin(AZ) * Math.cos(EL), FY = Math.sin(EL), FZ = Math.cos(AZ) * Math.cos(EL);
const aim = () => { cam.position.set(view.x + FX * view.d, FY * view.d, view.z + FZ * view.d); cam.lookAt(view.x, 0, view.z); cam.updateMatrixWorld(); };
const keep = () => { const f = 1 - clamp((view.d / view.fit - .35) / .65, 0, 1); view.d = clamp(view.d, view.fit * .35, view.fit); view.x = clamp(view.x, -6 - 26 * f - view.slack, 6 + 26 * f + view.slack); view.z = clamp(view.z, -4 - 14 * f, 5 + 14 * f); aim(); };
let quality = Math.min(window.devicePixelRatio || 1, 1.5), vorher = 0; const voll = quality;   // bringt weniger Schärfe nichts (z. B. Stromsparmodus mit 30 Bildern), gilt wieder die volle
const STEPS = [1.5, 1.25, 1, .85, .7].filter(s => s < quality);
const size = () => {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(quality); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const v = new T.Vector3(); let d = 50; view.x = 0; view.z = BER ? -1.5 : 1.6;
  for (; d < 125; d += 1) { view.d = d; aim(); let ok = true; for (const [x, z, y = 0] of [[-31, 2], [31, 2], [-21, -17], [22, -17], [-29, 18], [30, 17], ...(BER ? [[-20, -31, 9], [16, -31, 9]] : [])]) { v.set(x, y, z).project(cam); if (Math.abs(v.x) > .97 || Math.abs(v.y) > .93) ok = false; } if (ok) break; }
  view.fit = view.d = d *= 1.1; view.slack = w < h ? 22 : 0; keep();
};
const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(), ndc = new T.Vector2();
const toGround = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(plane, hit) || hit.set(999, 0, 999); };
const fingers = new Map(); let moved = 0, pinch = 0, touched = false;
const onScreen = new T.Vector3();
const pxDist = (wx, wy, wz, x, y) => { onScreen.set(wx, wy, wz).project(cam); return Math.hypot((onScreen.x + 1) / 2 * innerWidth - x, (1 - onScreen.y) / 2 * innerHeight - y); };
const nodeAt = (x, y, wide = 1) => {                                // Kreuzungsfläche, Ampelköpfe und Masten zählen alle
  const unit = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * view.d), p = toGround(x, y); let best = null, bd = wide;
  const test = (n, d) => { if (d < bd) { bd = d; best = n; } };
  for (const h of heads) for (const hy of [3.7, 2.6, 1]) test(h.n, pxDist(h.x, hy, h.z, x, y) / Math.max(30, unit * 1.5));
  for (const n of nodes) test(n, Math.hypot(p.x - n.x, p.z - n.z) / 5);
  return best;
};
let pressed = null, hover = null, armed = false, menu = null;
const pop = $('tempo'), spare = { uhr: 0, auge: 0 };
const taken = n => n.clock || n.eye;
const seat = n => ({ x: n.x - (n.rail ? 3.1 : STOP - .55), y: 5.4, z: n.z + HALF + .62 });     // die Uhr sitzt auf der Ampel vorne links
const showTray = () => { for (const k in spare) { $(k).hidden = spare[k] < 1; $(k).classList.toggle('arm', armed === k); } };
const give = k => { spare[k]++; showTray(); const t = $(k); t.classList.remove('neu'); void t.offsetWidth; t.classList.add('neu'); sound('new'); };
giveClock = () => give('uhr'); giveEye = () => give('auge');
const neuesAuge = () => ({ count: -1, said: 0, see: [[], []], lx: 0, ly: 0 });
const seatHelper = (k, n) => { if (!n || taken(n) || spare[k] < 1) return false; spare[k]--; armed = false; if (k === 'uhr') n.clock = { fast: false, t: PERIOD[0] }; else n.eye = neuesAuge(); n.pop = 1; showTray(); sound('new'); if (k === 'uhr') openMenu(n); return true; };
const seatClock = n => seatHelper('uhr', n), seatEye = n => seatHelper('auge', n);
const openMenu = n => { menu = n; pop.hidden = !n; if (n) { $('langsam').hidden = $('schnell').hidden = !n.clock; $('langsam').setAttribute('aria-pressed', !(n.clock && n.clock.fast)); $('schnell').setAttribute('aria-pressed', !!(n.clock && n.clock.fast)); placeMenu(); } };
const placeMenu = () => { const p = seat(menu); onScreen.set(p.x, p.y, p.z).project(cam); const w = pop.offsetWidth, h = pop.offsetHeight, x = (onScreen.x + 1) / 2 * innerWidth, y = (1 - onScreen.y) / 2 * innerHeight; pop.style.transform = `translate(${clamp(x - w / 2, 8, innerWidth - w - 8)}px,${y - h - 44 > 8 ? y - h - 44 : Math.min(y + 60, innerHeight - h - 8)}px)`; };
const tempo = fast => { const k = menu.clock; k.fast = fast; k.t = PERIOD[fast ? 1 : 0]; sound('tap'); openMenu(menu); };
$('langsam').onclick = () => { wake(); tempo(false); }; $('schnell').onclick = () => { wake(); tempo(true); };
$('zurueck').onclick = () => { spare[menu.clock ? 'uhr' : 'auge']++; menu.clock = menu.eye = null; openMenu(null); showTray(); sound('tap'); };
for (const kind of ['uhr', 'auge']) { const tray = $(kind); let from = null, far = false;
  tray.addEventListener('pointerdown', e => { wake(); e.preventDefault(); tray.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; far = false; openMenu(null); });
  tray.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (Math.hypot(x, y) > 12) far = true; if (far) { tray.classList.add('zieht'); tray.style.transform = `translate(${x}px,${y}px) scale(1.1)`; const n = nodeAt(e.clientX, e.clientY, 1.7); pressed = n && !taken(n) ? n : null; } });
  const drop = e => { if (!from) return; from = null; tray.style.transform = ''; tray.classList.remove('zieht'); const n = pressed; pressed = null; if (e.type === 'pointerup') { if (far) seatHelper(kind, n); else { armed = armed === kind ? false : kind; showTray(); } } };
  tray.addEventListener('pointerup', drop); tray.addEventListener('pointercancel', drop);
  tray.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seatHelper(kind, nodes.find(n => !taken(n))); } });
}
const tapAt = (x, y) => {
  const p = toGround(x, y).clone(), best = nodeAt(x, y); let bd;
  if (armed && best && !taken(best)) return void seatHelper(armed, best);
  if (menu) openMenu(null);
  const u = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * view.d);
  for (const n of nodes) if (taken(n)) { const q = seat(n), d = pxDist(q.x, q.y, q.z, x, y); if (d < Math.max(24, u * 1.25) && d < pxDist(q.x, 3.5, q.z, x, y)) { sound('tap'); return void openMenu(n); } }
  if (best) { if (time - (best.last ?? -9) < .3) return; best.last = time; touched = true; flip(best); return; }
  if (train.on) for (const t of TRAIN) { const q = onRail(train.f - t[1], tmpR); if (Math.hypot(q.x - p.x, q.z - p.z) < 2.6) return sound(HAF ? 'horn' : 'whistle'); }
  let c = null; bd = 2; for (const o of cars) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < bd) { bd = d; c = o; } }
  if (c) { c.hop = 1; sound(c.k === 'fire' ? 'siren' : 'honk'); }
};
canvas.addEventListener('pointerdown', e => { wake(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} if (!fingers.size) moved = 0; fingers.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); pinch = 0; pressed = fingers.size === 1 ? nodeAt(e.clientX, e.clientY) : null; });
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) { hover = e.pointerType === 'mouse' ? nodeAt(e.clientX, e.clientY) : null; canvas.style.cursor = hover ? 'pointer' : 'grab'; return; }
  const ox = f[0], oy = f[1];
  if (fingers.size === 1) { moved = Math.max(moved, Math.hypot(e.clientX - f[2], e.clientY - f[3])); if (moved > 22) { pressed = null; const a = toGround(ox, oy), ax = a.x, az = a.z, b = toGround(e.clientX, e.clientY); view.x += ax - b.x; view.z += az - b.z; keep(); } }
  f[0] = e.clientX; f[1] = e.clientY;
  if (fingers.size === 2) { moved = 99; pressed = null; const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { view.d *= pinch / d; keep(); } pinch = d; }
});
const lift = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; pressed = null; if (!fingers.size && moved <= 22 && e.type === 'pointerup') tapAt(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); view.d *= Math.exp(e.deltaY * .001); keep(); }, { passive: false });
canvas.addEventListener('click', () => {});                // sonst lenkt der Browser Tipps auf nahe Knöpfe um
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', size, { signal: ENDE.signal });
if (location.hash === '#dino') museum.rest = 3;
if (location.hash === '#uhr' || location.hash === '#auge') setTimeout(() => { giveClock(); if (location.hash === '#auge') giveEye(); }, 600);   // zum Ausprobieren ohne erstes Haus
let callFire = false;
$('bTrain').onclick = () => { wake(); startTrain(); };
$('bFire').onclick = () => { wake(); if (!cars.some(c => c.k === 'fire')) callFire = true; sound('siren'); };
$('bSnd').onclick = () => { wake(); loud = !loud; $('bSnd').classList.toggle('off', !loud); $('bSnd').setAttribute('aria-pressed', loud); };
$('fps').hidden = !EINST.bilder;

/* ---------- Zeichnen ---------- */
const RED = rgb(0xff3b30), YEL = rgb(0xffc21a), GRN = rgb(0x2ee06a), DIM = [[.36, .16, .17], [.36, .29, .13], [.13, .30, .19]];
const ON = [RED, YEL, GRN], WHITE = [1, 1, 1], BLUE = rgb(0x3aa0ff), ORANGE = rgb(0xff8a1f), VIOLET = rgb(0xa06be0);
const lightOf = (n, axis) => n.cur === axis && n.st !== 'r' ? (n.st === 'g' ? 2 : 1) : 0;
const camQ = () => { const e = cam.matrixWorld.elements; return e; };
const board = (m, i, x, y, z, s) => { const e = camQ(), a = m.instanceMatrix.array, k = i * 16; for (let j = 0; j < 3; j++) { a[k + j] = e[j] * s; a[k + 4 + j] = e[4 + j] * s; a[k + 8 + j] = e[8 + j] * s; } a[k + 3] = a[k + 7] = a[k + 11] = 0; a[k + 12] = x; a[k + 13] = y; a[k + 14] = z; a[k + 15] = 1; };
const cabCols = [0xff5a4e, 0x3f9bf0, 0x46c07a, 0xffc531, 0xb27be0, 0xff9f43, 0x35c4c4, 0xff86b0].map(rgb), count = {};
let time = 0;
const approaches = lanes.filter(l => l.end);
const bitMesh = inst(new Build().add(G.box, 0xffffff, 0, 0, 0, .3, .3, .3, { tint: 1 }).geo(), litMat, 150);
const ropes = inst(new Build().add(G.box, 0x39424e, 0, -.5, 0, .07, 1, .07).geo(), litMat, 3), hooks = inst(new Build().rbox(0xffc531, 0, -.2, 0, .9, .3, .9, .08).geo(), litMat, 3);
// Tafel oben links: was braucht die Baustelle noch? Reine Anzeige, Tipps gehen hindurch.
const needCv = $('bedarf');
// Bilder für die Tafel werden einmal aus den echten Modellen fotografiert, so sieht die Ware genauso aus wie auf dem Laster.
const snap = (() => { const N = 128, rt = new T.WebGLRenderTarget(N, N), sc = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100), px = new Uint8Array(N * N * 4);
  return geo => { const m = new T.Mesh(geo, litMat); sc.add(m); geo.computeBoundingSphere(); const s = geo.boundingSphere, R = s.radius * .92; Object.assign(oc, { left: -R, right: R, top: R, bottom: -R }); oc.updateProjectionMatrix(); oc.position.set(s.center.x + 14, s.center.y + 18, s.center.z + 30); oc.lookAt(s.center);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, oc); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); sc.remove(m); geo.dispose();
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N); for (let y = 0; y < N; y++) d.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(d, 0, 0); return c; }; })();
const pics = {}, goodPic = k => { if (!pics[k]) { const g = GOODS[k], b = g.pump ? V[g.pump]() : new Build(); g.f && g.f(b); if (g.col) { const c = rgb(g.col); for (let i = 0; i < b.c.length; i += 4) if (b.c[i + 3]) for (let j = 0; j < 3; j++) b.c[i + j] *= c[j]; } pics[k] = snap(b.geo()); } return pics[k]; };
const wholePic = o => o.pic || (o.pic = snap(wholeGeo(o)));
const schildCv = document.createElement('canvas'); schildCv.width = schildCv.height = 256; const schildTex = new T.CanvasTexture(schildCv); schildTex.minFilter = T.LinearFilter; schildTex.generateMipmaps = false;
const FONT = 'px ui-rounded,"Nunito","Trebuchet MS",system-ui,sans-serif';
const paintSign = o => { const g = schildCv.getContext('2d'), box = (x, y, w, h, q, c) => { g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, q) : g.rect(x, y, w, h); g.fill(); }; g.clearRect(0, 0, 256, 256); box(4, 4, 248, 248, 34, '#ffc21a'); box(16, 16, 224, 224, 24, '#dff2fb'); g.drawImage(wholePic(o), 24, 20, 208, 208); schildTex.needsUpdate = true; };
paintNeed = () => { const o = site.bau, n = o.steps.length, g = needCv.getContext('2d'); needCv.width = 196 + Math.max(n * 104, 330); needCv.height = 180; $('bau').hidden = false; $('bau').setAttribute('aria-label', 'Wir bauen: ' + o.def.titel);
  if (site.schild !== o) { site.schild = o; paintSign(o); }
  g.drawImage(wholePic(o), 0, 0, 180, 180); g.fillStyle = '#17324d'; g.font = '800 46' + FONT; g.textBaseline = 'middle'; g.fillText(o.def.titel, 198, 32);
  o.steps.forEach((s, i) => { const x = 196 + i * 104 + 48; g.beginPath(); g.arc(x, 120, 46, 0, 7); g.fillStyle = s.done ? '#c9f2d4' : '#e6edf3'; g.fill(); g.drawImage(goodPic(s.good), x - 42, 78, 84, 84);
    if (s.done) { g.fillStyle = '#2ecc62'; g.beginPath(); g.arc(x + 27, 153, 22, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 17, 154); g.lineTo(x + 24, 161); g.lineTo(x + 38, 145); g.stroke(); } });
  }; paintNeed();
showNew = () => { const b = $('bau'); b.classList.remove('neu'); void b.offsetWidth; b.classList.add('neu'); }; showNew();
const schild = inst(new T.PlaneGeometry(1, 1), spriteMat(schildTex, { transparent: true, depthWrite: false }), 1, 4);
// Pfeile an jeder Ausfahrt. Will dort gerade jemand hinaus, laufen sie leuchtend auf die Straße, und das Fahrzeug blinkt.
const pfeilGeo = new T.ShapeGeometry(new T.Shape([[-.42, -.62], [-.02, -.62], [.42, 0], [-.02, .62], [-.42, .62], [.02, 0]].map(p => new T.Vector2(p[0], p[1])))).rotateX(-Math.PI / 2), pfeile = inst(pfeilGeo, colMat, 72, -7.8), WEG = {};
const drawRaus = () => { let n = 0; const einer = (p, u, q, col) => { if (n >= 72) return; onPath(p, u * p.len, WEG); put(pfeile, n, WEG.x, 0, WEG.z, WEG.dx, -WEG.dz, q); tone(pfeile, n++, col); }, aktiv = new Set(cars.filter(c => c.raus).map(c => c.raus));
  for (const p of [O.go, ...(O.go ? [] : [WOOD_GO, MIX_GO]), O.werft ? O.werft[2] : YARD_GO, DINO_GO, ...bays.map(b => b.goP)]) if (p && !aktiv.has(p)) for (const u of [.3, .55, .8]) einer(p, u, .62, [.80, .84, .88]);
  for (const p of aktiv) for (let i = 0; i < 5; i++) einer(p, (i / 5 + time * .45) % 1, 1.05, ORANGE); flush(pfeile, n); };
const signTex = mkTex(512, 128, g => {
  [['#ffc21a', 0], ['#2f8f5b', 1], ['#2f7fd1', 2], ['#8a5fc7', 3]].forEach(([bg, i]) => { g.save(); g.translate(64 + i * 128, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fill();
    if (!i) { g.fillStyle = '#e8442e'; g.beginPath(); g.arc(0, 12, 33, Math.PI, 0); g.fill(); g.fillStyle = '#ff7a5c'; g.fillRect(-7, -25, 14, 36); g.fillStyle = '#b8301e'; g.beginPath(); g.ellipse(0, 14, 43, 7, 0, 0, 7); g.fill(); }
    else if (HAF) { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath();
      if (i === 1) { g.fillRect(-36, 2, 72, 30); g.fillRect(-26, -30, 52, 26); g.fillStyle = bg; for (let k = -2; k < 3; k++) { g.fillRect(k * 13 - 2, 8, 4, 18); if (k > -2 && k < 2) g.fillRect(k * 13 - 2, -25, 4, 16); } }
      else if (i === 2) { g.arc(0, -28, 8, 0, 7); g.moveTo(0, -20); g.lineTo(0, 34); g.moveTo(-15, -8); g.lineTo(15, -8); g.moveTo(-30, 10); g.quadraticCurveTo(-26, 34, 0, 34); g.quadraticCurveTo(26, 34, 30, 10); g.stroke(); }
      else { g.moveTo(-4, -38); g.lineTo(-4, 8); g.lineTo(-34, 8); g.fill(); g.beginPath(); g.moveTo(4, -26); g.lineTo(4, 8); g.lineTo(26, 8); g.fill(); g.beginPath(); g.moveTo(-38, 15); g.lineTo(38, 15); g.lineTo(24, 35); g.lineTo(-24, 35); g.fill(); } }
    else if (i === 3 && BER) { for (const [x, w, h, c, d] of [[-20, 9, 34, '#e3c8ff', 24], [20, 9, 30, '#e3c8ff', 24], [0, 14, 62, '#ffffff', 30]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, d - h - 6); g.lineTo(x + w, d - h + 10); g.lineTo(x + w, d); g.lineTo(x - w, d); g.lineTo(x - w, d - h + 10); g.fill(); } }
    else if (i === 3) { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 20); g.lineTo(20, -20); g.stroke(); for (const [x, y] of [[-29, 17], [-17, 29], [29, -17], [17, -29]]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } }
    else if (i === 2) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-24, 22); g.lineTo(-24, -20); g.quadraticCurveTo(-24, -34, 0, -34); g.quadraticCurveTo(24, -34, 24, -20); g.lineTo(24, 22); g.fill(); g.fillStyle = bg; g.fillRect(-16, -20, 32, 18); for (const q of [-13, 13]) { g.beginPath(); g.arc(q, 11, 5, 0, 7); g.fill(); } g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-15, 26); g.lineTo(-24, 38); g.moveTo(15, 26); g.lineTo(24, 38); g.moveTo(-19, 32); g.lineTo(19, 32); g.stroke(); }
    else { g.fillStyle = '#eef3f6'; g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; g.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); g.lineTo(Math.cos(a + .36) * 30, Math.sin(a + .36) * 30); } g.fill(); g.fillStyle = '#8fa1ae'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); } g.restore(); }); });
const signs = [0, 1, 2, 3].map(i => { const q = new T.PlaneGeometry(1, 1), u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 4); return inst(q, spriteMat(signTex, { transparent: true, depthWrite: false }), 6, 4); });
const saw = (() => { const s = new T.Shape(); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 1.35, Math.sin(a) * 1.35); s.lineTo(Math.cos(a + .32) * 1.05, Math.sin(a + .32) * 1.05); } const b = new Build(); b.add(new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false }), 0xe4ebf0, 0, 0, 0); b.add(G.cyl, 0xe8442e, 0, 0, .1, .32, .2, .32, { rx: Math.PI / 2 }); const m = b.mesh(); m.position.set(14, 3.7, -11.1); return m; })();
const clockMesh = (() => { const b = new Build(), o = { rx: Math.PI / 2 }; for (const q of [-1, 1]) { b.add(G.cyl, 0xffc531, q * .62, .82, -.05, .34, .3, .34, { rx: Math.PI / 2, rz: 0 }); b.rbox(0x17324d, q * .4, -1.18, .1, .3, .42, .5, .1); }
  b.add(G.cyl, 0xe8442e, 0, 0, 0, 1, .55, 1, o); b.add(G.cyl, 0xffffff, 0, 0, .1, .82, .4, .82, o); for (const q of [-1, 1]) { b.add(G.ball, 0x17324d, q * .3, .22, .31, .11, .15, .05); } b.box(0x17324d, 0, -.5, .31, .4, .08, .04);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(0x9fb0bd, Math.cos(a) * .68, Math.sin(a) * .68 - .05, .31, .1, .1, .03); } return inst(b.geo(), litMat, 8); })();
const handMesh = inst(new Build().rbox(0x2f7fd1, 0, 0, 0, .12, .62, .06, .03).geo(), litMat, 8);
const segMesh = inst(new T.RingGeometry(2.34, 2.86, 3, 1, -.105, .21).rotateX(-Math.PI / 2), colMat, 192, -7.3), segBase = inst(new T.RingGeometry(2.26, 2.94, 48).rotateX(-Math.PI / 2), colMat, 8, -7.35);
const spin = (m, i, p, a, k, dz) => { const e = m.instanceMatrix.array, j = i * 16, c = Math.cos(a) * k, q = Math.sin(a) * k; e[j] = c * FC; e[j + 1] = q; e[j + 2] = -c * FS; e[j + 3] = 0; e[j + 4] = -q * FC; e[j + 5] = c; e[j + 6] = q * FS; e[j + 7] = 0; e[j + 8] = FS * k; e[j + 9] = 0; e[j + 10] = FC * k; e[j + 11] = 0; e[j + 12] = p.x + FS * dz; e[j + 13] = p.y; e[j + 14] = p.z + FC * dz; e[j + 15] = 1; };
const LID = .62, LS = Math.sin(LID), LC = Math.cos(LID);     // das Auge schaut schräg nach oben zur Kamera
const eyeMesh = (() => { const b = new Build(); for (const q of [-1, 1]) b.rbox(0x6a3fb0, q * .4, -1.18, .1, .3, .42, .5, .1); b.add(G.puff, 0x8a55d0, 0, 0, 0, 1.04, 1.04, 1.04); b.add(G.puff, 0xffffff, 0, .3 * LS, .3 * LC, .84, .84, .84); for (const q of [-.55, 0, .55]) b.box(0x6a3fb0, q, 1.08 - Math.abs(q) * .35, -.3, .13, .42, .13, { rz: -q * .9 }); return inst(b.geo(), litMat, 8); })();
const irisMesh = (() => { const g = new Build().add(G.puff, 0x2f9bff, 0, 0, 0, .46, .46, .12).add(G.puff, 0x17233d, 0, 0, .06, .27, .27, .1).add(G.ball, 0xffffff, -.12, .14, .15, .09, .09, .04).geo(); g.rotateX(-LID); return inst(g, litMat, 8); })();
const dotMesh = inst(new T.IcosahedronGeometry(.34, 1), new T.ShaderMaterial({ vertexShader: colMat.vertexShader, fragmentShader: colMat.fragmentShader }), 48);
const drawEyes = dt => { let n = 0, d = 0;
  for (const nd of nodes) if (nd.eye) { const e = nd.eye, p = seat(nd), telling = e.count >= 0, ax = telling ? 1 - nd.cur : nd.cur; let tx = 0, ty = -.1, m = 0;
    e.see.forEach((list, a) => list.forEach((c, i) => { let x, y, z; if (c.train !== undefined) { onRail(train.f - TRAIN[c.train][1], tmpR); if (tmpR.z < -14.5) return; x = tmpR.x; y = 3.5; z = tmpR.z; } else { if (c.out || c.gone) return; x = c.x; y = TOP[c.k] + .1; z = c.z; }
      if (a === ax) { tx += x - p.x; ty += -(z - p.z) * .8; m++; } if (d >= 48) return;
      const lit = telling && a === ax && i < e.said, up = lit ? Math.max(0, 1 - Math.abs(e.count / .28 - i - .5)) * .7 : 0; put(dotMesh, d, x, y + up, z, 1, 0, lit ? 1.35 : 1); tone(dotMesh, d++, lit ? YEL : VIOLET); }));
    const l = Math.hypot(tx, ty) || 1, k = Math.min(1, dt * 6); e.lx += ((m ? tx / l : 0) - e.lx) * k; e.ly += ((m ? ty / l : 0) - e.ly) * k;
    p.y += telling ? Math.abs(Math.sin(e.count * 11.2)) * .16 : 0; spin(eyeMesh, n, p, 0, 1.15, 0);
    const up = e.ly * .3; spin(irisMesh, n++, { x: p.x + FC * e.lx * .33, y: p.y + 1.24 * LS + up * LC, z: p.z - FS * e.lx * .33 }, 0, 1.15, 1.24 * LC - up * LS - .06); }
  flush(eyeMesh, n); flush(irisMesh, n); flush(dotMesh, d); };
const drawClocks = () => { let n = 0, g = 0, b = 0;
  for (const nd of nodes) if (nd.clock) { const k = nd.clock, full = PERIOD[k.fast ? 1 : 0], left = nd.st === 'g' ? clamp(k.t / full, 0, 1) : 0, p = seat(nd), soon = nd.st === 'g' && k.t < 1.2;
    p.y += soon ? Math.abs(Math.sin(time * 14)) * .22 : 0;                       // kurz vorm Umschalten hüpft sie
    spin(clockMesh, n, p, soon ? Math.sin(time * 22) * .12 : 0, 1.2, 0); spin(handMesh, n++, p, -(1 - left) * 6.2832, 1.2, .46);
    put(segBase, b, nd.x, 0, nd.z); tone(segBase, b++, [.18, .24, .36]);
    const on = Math.ceil(left * 24); for (let i = 0; i < on; i++) { const a = Math.PI / 2 + (i + .5) / 24 * 6.2832; put(segMesh, g, nd.x, 0, nd.z, Math.cos(a), Math.sin(a)); tone(segMesh, g++, soon ? YEL : BLUE); } }
  flush(clockMesh, n); flush(handMesh, n); flush(segMesh, g); flush(segBase, b); if (menu) placeMenu(); };
const swing = { a: .5, r: 4, y: 5 };
const pBody = (() => { const b = new Build(); b.add(new T.CylinderGeometry(.62, 1, 1, 7).toNonIndexed(), 0xffffff, 0, .7, 0, .21, .56, .28, { tint: 1 }); return inst(b.geo(), litMat, 48); })();
const pHead = inst(new Build().add(G.ball, 0xffffff, 0, 1.2, 0, .27, .28, .27, { tint: 1 }).box(0x2b2233, .255, 1.2, -.1, .04, .08, .06).box(0x2b2233, .255, 1.2, .1, .04, .08, .06).geo(), litMat, 48);
const pCap = inst(new Build().add(new T.SphereGeometry(1, 8, 3, 0, 6.2832, 0, 1.75).toNonIndexed(), 0xffffff, -.05, 1.31, 0, .29, .22, .3, { tint: 1 }).geo(), litMat, 48);
const pLimb = inst(new Build().box(0xffffff, 0, -.42, 0, .16, .46, .16, { tint: 1 }).geo(), litMat, 192);
const pItem = inst(new Build().box(0xffffff, 0, -.16, 0, .32, .28, .18, { tint: 1 }).geo(), litMat, 48);
const limb = (i, p, ox, oy, oz, a) => { const k = p.k, c = p.dx, s = -p.dz, ca = Math.cos(a) * k, sa = Math.sin(a) * k, m = pLimb.instanceMatrix.array, j = i * 16; m[j] = c * ca; m[j + 1] = sa; m[j + 2] = -s * ca; m[j + 3] = 0; m[j + 4] = -c * sa; m[j + 5] = ca; m[j + 6] = s * sa; m[j + 7] = 0; m[j + 8] = s * k; m[j + 9] = 0; m[j + 10] = c * k; m[j + 11] = 0; m[j + 12] = p.x + (c * ox + s * oz) * k; m[j + 13] = p.y + p.hy + oy * k; m[j + 14] = p.z + (-s * ox + c * oz) * k; m[j + 15] = 1; };
const drawFolk = () => { let n = 0, nl = 0, ni = 0;
  for (const p of folk) { if (n >= 48) break; const k0 = p.k; if (p.szene) { const g = p.haus.g.position; p.szene(p, time); p.x = g.x + p.lx; p.z = g.z + p.lz; p.y += g.y; } let a = p.a; if (p.worker && site.party > 0) a = 'cheer';
    if (!p.szene) p.y = p.x > 5.1 && p.x < 7.05 && p.z > -13.6 && p.z < -1.6 ? .42 : 0; p.hy = a === 'cheer' ? Math.abs(Math.sin(time * 6 + (p.szene ? p.off * 500 : p.ph))) * (p.szene ? .22 : .5) : a === 'walk' ? Math.abs(Math.sin(p.ph)) * .05 : 0;
    if (p.ride >= 0) { const w = time * .16 + p.ride * Math.PI / 4; p.k *= k0 < .8 ? .85 : .74; p.x = 2 + Math.cos(w) * 3.3 + (k0 < .8 ? .22 : -.2); p.y = 4.6 + Math.sin(w) * 3.3 - (k0 < .8 ? .72 : .92); p.z = 13.05; p.dx = 0; p.dz = 1; }
    const c = p.dx, s = -p.dz, y = p.y + p.hy, sw = a === 'walk' ? Math.sin(p.ph) * .75 : 0, sitz = a === 'sitz';
    put(pBody, n, p.x, y, p.z, c, s, p.k); tone(pBody, n, p.shirt); put(pHead, n, p.x, y, p.z, c, s, p.k); tone(pHead, n, p.skin); put(pCap, n, p.x, y, p.z, c, s, p.helm ? p.k * 1.07 : p.k); tone(pCap, n++, p.helm ? p.helmF || HELM : p.hair);
    limb(nl, p, 0, .46, -.13, sitz ? 1.45 : sw); tone(pLimb, nl++, p.pants); limb(nl, p, 0, .46, .13, sitz ? 1.45 : -sw); tone(pLimb, nl++, p.pants);
    const up = sitz ? (p.jubel ? 2.8 : 1.2) : a === 'wave' ? 2.6 + Math.sin(time * 9) * .35 : a === 'cheer' ? 2.9 : a === 'pull' ? 1.3 + Math.sin(time * 6) * .3 : 0, hit = a === 'hammer' ? 1.5 + Math.sin(time * 11) * .8 : up || sw, hold = p.item ? 1 : 0;
    limb(nl, p, 0, .92, -.33, up || -sw); tone(pLimb, nl++, p.shirt); limb(nl, p, 0, .92, .33, hold && !up ? .9 : hit); tone(pLimb, nl++, p.shirt);
    if (p.item) { const q = p.k; put(pItem, ni, p.x + (c * .38 + s * .33) * q, y + .72 * q, p.z + (-s * .38 + c * .33) * q, c, s, q); tone(pItem, ni++, p.item); }
    p.k = k0; }
  flush(pBody, n); flush(pHead, n); flush(pCap, n); flush(pLimb, nl); flush(pItem, ni); };
const drawChain = (dt, nl) => {
  drawFolk(); drawClocks(); drawEyes(dt);
  drawBau(dt);
  saw.rotation.z = -time * 3; board(schild, 0, O.schild[0], 4.3, O.schild[1], 4.1); flush(schild, 1); board(signs[1], 0, 17.7, 6.8, -7.7, 2.6); flush(signs[1], 1); board(signs[2], 0, HAF ? 2.8 : 1.5, HAF ? 7.4 : 8.1, -4.6, 3); flush(signs[2], 1); board(signs[3], 0, -28.7, HAF ? 5 : 6, 9.6, 2.7); flush(signs[3], museum.truck && museum.truck.exit && !(museum.truck.wait > 7) ? 2 : 1);
  // Portalkran am Gleis
  let nr = 0, x = 12.4, y = 4.1, held = false; const t = yard.truck && !yard.truck.load ? yard.t : 0;
  if (t > 0) { x = t < 2.6 ? mix(12.4, RAILX, t / 1.1) : mix(RAILX, YARD[0], (t - 2.7) / 1.5); y = t < 2 ? mix(4.1, 1.75, (t - 1.1) / .8) : t < 4.2 ? mix(1.75, 3.9, (t - 2) / .7) : mix(3.9, 1.6, (t - 4.2) / .9); held = t > 1.9; }
  put(ropes, nr, x, 5.2, -7.75, 1, 0, 1, 5.2 - y, 1); put(hooks, nr++, x, y + .1, -7.75, 0, -1);
  if (held) cargoPut(yard.good, x, y - 1, -7.75, 0, -1);
  yard.held = held;
  // Baustellenkran
  const q = site.t; let tx, ty, tz, has = false;
  if (site.from) { const g = dropAt(site.step), hy = Math.min(g[1] + 1.4, 8.4), top = Math.min(Math.max(hy + 1.2, 5.4), 9), k = (q - 1.7) / 2; tx = mix(O.eng ? O.dock[0] : O.dock[0] + .6, g[0], k); tz = mix(O.dock[1], g[2], k); ty = q < .9 ? mix(5, 1.9, q / .8) : q < 3.7 ? mix(1.9, top, (q - .9) / .8) : mix(top, hy, (q - 3.7) / 1.2); has = q > .9; }
  else { const a = .5 + Math.sin(time * .22) * .75; tx = O.kran[0] + Math.cos(a) * 4; tz = O.kran[1] - Math.sin(a) * 4; ty = 6; }
  const wa = Math.atan2(-(tz - O.kran[1]), tx - O.kran[0]), wr = Math.hypot(tx - O.kran[0], tz - O.kran[1]), e = Math.min(1, dt * (site.from ? 7 : 2)); let da = wa - swing.a; da = Math.atan2(Math.sin(da), Math.cos(da));
  swing.a += da * e; swing.r += (wr - swing.r) * e; swing.y += (ty - swing.y) * e; crane.rotation.y = swing.a;
  const hx = O.kran[0] + Math.cos(swing.a) * swing.r, hz = O.kran[1] - Math.sin(swing.a) * swing.r;
  put(ropes, nr, hx, 10.8, hz, 1, 0, 1, 10.8 - swing.y, 1); put(hooks, nr++, hx, swing.y + .1, hz); if (has) cargoPut(site.step.good, hx, swing.y - 1, hz, 1, 0);
  if (air.job && air.hold !== null) { put(ropes, nr, air.x, air.y - 1, air.z, 1, 0, 1, 1.9, 1); put(hooks, nr++, air.x, air.y - 2.8, air.z); }
  flush(ropes, nr); flush(hooks, nr); for (const k in cargo) flush(cargo[k], cargoN[k]);
  // Konfetti und Beton
  let nb = 0; for (const b of bits) if (b.t > 0) { b.t -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .1) { b.y = .1; b.vx = b.vz = 0; } put(bitMesh, nb, b.x, b.y, b.z, Math.cos(b.t * 6), Math.sin(b.t * 6), Math.min(1, b.t * 3)); tone(bitMesh, nb++, b.c); } flush(bitMesh, nb);
};
const draw = dt => {
  for (const k in cargo) cargoN[k] = 0; for (const k in fleet) count[k] = 0; const faces = [0, 0, 0, 0, 0]; let nb = 0, ng = 0, nl = 0, nk = 0;
  for (const c of cars) {
    if (c.e) poseOf(c.e, c.s, c);
    if (c.e) if (c.e.p0 && c.e.turn === false || !c.e.p0) { c.dx = c.e.dx ?? c.dx; c.dz = c.e.dz ?? c.dz; }
    const y = Math.sin(c.hop * Math.PI) * .7, m = fleet[c.k], i = count[c.k]++;
    if (i >= m.instanceMatrix.count) continue;
    put(m, i, c.x, y, c.z, c.dx, -c.dz); tone(m, i, c.col);
    if (c.load) { const h = c.k === 'heavy', o = h ? .6 : .5; cargoPut(c.load, c.x - c.dx * o, y + (h ? .72 : .64), c.z - c.dz * o, c.dx, -c.dz); }
    if (c.job && c.exit && !(c.wait > 7)) board(signs[c.museum ? 3 : 0], c.museum ? 1 : nk++, c.x, TOP[c.k] + 1.3 + y + Math.sin(time * 4) * .15, c.z, 1.9);
    put(blob, nb, c.x + .3, 0, c.z - .26, c.dx, -c.dz, c.len * 1.55, 1, 2.5); tone(blob, nb++, WHITE);
    const f = c.smile > 0 ? 2 : c.lass > 0 && c.v < 1.2 ? 4 : c.jam > 0 && c.wait > 2 ? 3 : c.wait > GEDULD[EINST.geduld][1] ? 1 : c.wait > GEDULD[EINST.geduld][0] ? 0 : -1;
    if (f >= 0) { const s = f === 1 ? 1 + Math.sin(time * 7 + c.x) * .07 : 1; board(faceQuads[f], faces[f]++, c.x, TOP[c.k] + 1 + y, c.z, s); }
    if (c.k === 'fire' && Math.floor(time * 5) % 2) { board(glow, ng, c.x + c.dx * 1.4, 2.3, c.z + c.dz * 1.4, 3.2); tone(glow, ng++, BLUE); }
    if (c.raus && Math.floor(time * 4) % 2) { board(glow, ng, c.x + c.dx * c.len * .3, TOP[c.k] + .3, c.z + c.dz * c.len * .3, 3.4); tone(glow, ng++, ORANGE); }
    if (c.k === 'heavy' && Math.floor(time * 3) % 2) { board(glow, ng, c.x + c.dx * 2, 2.6, c.z + c.dz * 2, 2.4); tone(glow, ng++, ORANGE); }
  }
  const tc = [0, 0, 0, 0];
  if (HAF) { const open = rail.gate, on = train.on && train.f > 2; klappen.forEach(m => { m.visible = open > .02; m.rotation.z = open * 1.5; }); put(unterwasser, 0, 8.55, 0, RZ, 1, 0, 3.3, 1, 6.8); tone(unterwasser, 0, [.267, .773, .847]); flush(unterwasser, open > .02 ? 1 : 0);
    if (on) { axle(RAILWAY, train.f, FRO); axle(RAILWAY, train.f - 6, REA); const l = Math.hypot(FRO.x - REA.x, FRO.z - REA.z), dx = (FRO.x - REA.x) / l, dz = (FRO.z - REA.z) / l, x = (FRO.x + REA.x) / 2, z = (FRO.z + REA.z) / 2, q = clamp((train.f - 2) / 5, .01, 1) * clamp((RL + 8 - train.f) / 5, .01, 1), y = Math.sin(time * 1.3) * .05 - .12;
      put(SCHIFF, 0, x, y, z, dx, -dz, q); if (train.logs && !(yard.truck && !yard.truck.load && yard.t > 1.9)) cargoPut(train.good, x - dx * .75, y + 1.32 * q, z - dz * .75, dx, -dz, q); }
    flush(SCHIFF, on ? 1 : 0); }
  if (train.on && !HAF) for (const [k, off] of TRAIN) {
    const s = train.f - off; if (s < 1 || s > RL - .2) continue;
    onRail(s, tmpR); put(trainParts[k], tc[k], tmpR.x, 0, tmpR.z, tmpR.dx, -tmpR.dz); tc[k]++; if (k === 3 && train.logs && !(yard.truck && !yard.truck.load && yard.t > 1.9)) cargoPut(train.good, tmpR.x, .8, tmpR.z, tmpR.dx, -tmpR.dz);
    if (tmpR.z > -13.4) { put(blob, nb, tmpR.x + .4, 0, tmpR.z - .3, tmpR.dx, -tmpR.dz, 5.4, 1, 3); tone(blob, nb++, WHITE); }
  }
  trainParts.forEach((m, i) => flush(m, tc[i]));
  if (train.on && train.wait > 4) { onRail(train.f, tmpR); const f = train.wait > 18 ? 1 : 0; board(faceQuads[f], faces[f]++, tmpR.x, 4.6, tmpR.z, 1.25); }
  for (const k in fleet) flush(fleet[k], Math.min(count[k], fleet[k].instanceMatrix.count));
  flush(blob, nb); faceQuads.forEach((m, i) => flush(m, faces[i]));

  nodes.forEach((n, i) => {
    const a = n.ang * Math.PI / 2, hint = !touched && !calm && i === 0 ? .16 * Math.abs(Math.sin(time * 3.2)) : 0, s = 1 + Math.sin(n.pop * Math.PI) * .28 + hint + (n.st === 'r' ? .1 * Math.sin(time * 9) : 0);
    put(arrows, i, n.x, 0, n.z, Math.cos(a), Math.sin(a), s); tone(arrows, i, n.st === 'g' ? GRN : YEL);
    if (n.rail) bars.forEach(b => { b.rotation.x = (1 - n.gate) * 1.35; });
    const hot = n === pressed || n === hover, jam = n.help > 0 && n.st === 'g', big = (hot ? 1.14 : jam ? 1.1 + .1 * Math.sin(time * 7) : 1) * (1 + Math.sin(n.pop * Math.PI) * .14 + hint);
    put(discs, i, n.x, 0, n.z, 1, 0, big); tone(discs, i, hot ? [.22, .30, .44] : [.27, .32, .40]);
    put(rings, i, n.x, 0, n.z, 1, 0, big); tone(rings, i, hot ? YEL : armed && !taken(n) ? BLUE : n.eye ? VIOLET : jam ? ORANGE : WHITE);
  }); flush(discs, nodes.length); flush(rings, nodes.length); flush(arrows, nodes.length);
  approaches.forEach((l, i) => { const o = .45; put(lines, i, l.ex + l.dx * .12 - l.dz * o, 0, l.ez + l.dz * .12 + l.dx * o, l.dx, -l.dz, .44, 1, 3); tone(lines, i, ON[lightOf(l.end, l.axis)]); }); flush(lines, approaches.length);
  heads.forEach((h, i) => {
    const on = lightOf(h.n, h.axis);
    for (let k = 0; k < 3; k++) { const y = 3.7 - k * .78, j = i * 3 + k; put(lamps, j, h.x, y, h.z, FC, FS, k === on ? 1.08 : .9); tone(lamps, j, k === on ? ON[k] : DIM[k]); }
    board(glow, ng, h.x + FS * .2, 3.7 - on * .78, h.z + FC * .2, 2.3); tone(glow, ng++, ON[on]);
  }); flush(lamps, heads.length * 3); flush(glow, ng);

  drawRaus(); flush(signs[0], nk); drawChain(dt, nl);
  wheel.visible = STA; saw.visible = !HAF; wheel.rotation.z = time * .16;
  for (let i = 0; i < 8; i++) { const a = wheel.rotation.z + i * Math.PI / 4; put(cabin, i, 2 + Math.cos(a) * 3.3, 4.6 + Math.sin(a) * 3.3, 13); tone(cabin, i, cabCols[i]); } flush(cabin, STA ? 8 : 0);
  if (BER) { const q = BAHN; for (let i = 0; i < 8; i++) { const u = (time * .022 + i / 8) % 1, k = u < .5 ? u * 2 : 2 - u * 2; put(gondel, i, q.x + (u < .5 ? .95 : -.95), q.y0 + (q.y1 - q.y0) * k + .1, q.z0 + (q.z1 - q.z0) * k); tone(gondel, i, cabCols[i]); } flush(gondel, 8); boat.visible = false; }
  { const a = time * .12, x = (HAF ? 12.6 : 14.4) + Math.cos(a) * (HAF ? .8 : 1.1), z = (HAF ? 9.4 : 9.1) + Math.sin(a) * 1.1; boat.position.set(x, .02 + Math.sin(time * 1.6) * .04, z); boat.rotation.y = Math.atan2(-Math.cos(a) * 2.9, -Math.sin(a) * 1.3); }
  cloudAt.forEach((c, i) => put(clouds, i, c[0], .2 + Math.sin(time * .7 + i * 2) * .14, c[1], c[2] ? 0 : 1, c[2] ? 1 : 0, 1.05, 1.15, 1.05));
  deco.forEach((c, i) => put(clouds, cloudAt.length + i, c[0] + Math.sin(time * .1 + i) * 1.5, (c[3] || -3) + Math.sin(time * .5 + i) * .2, c[1], 1, 0, c[2])); if (HAF) { WELLE.forEach((w, i) => { const q = Math.sin(time * .9 + w[2]), k = Math.max(q, .01); put(wellen, i, w[0] + time % 1 * 0, 0, w[1] + q * .3, 1, 0, 1.9 * k, 1, .16); tone(wellen, i, [.55, .86, .93]); }); flush(wellen, WELLE.length); } flush(clouds, cloudAt.length + deco.length);
  let ns = 0; for (const p of puffs) if (p.t < 2.4) { p.t += dt; const s = .28 + p.t * .36; put(smoke, ns++, p.x + p.t * 1.5, (p.y || 3.1) + p.t * 1.6, p.z + p.t * .5, 1, 0, (p.y ? .7 : 1) * s * (p.t > 1.8 ? (2.4 - p.t) / .6 : 1)); } flush(smoke, ns);
  renderer.render(scene, cam);
};

/* ---------- Spielschleife ---------- */
let nextCar = 0, lauf = 0, laune = 1, pruef = 0;
// Der Verkehr wächst über einige Minuten. Warten viele lange, kommen weniger Autos nach; läuft es gut, werden es wieder mehr.
const autos = () => { const t = Math.min(1, lauf / RUHE); return Math.round(Math.max(5, MAX_AUTOS[EINST.verkehr] * (.35 + .65 * t) * (EINST.anpassen ? laune : 1))); };
const stepLaune = dt => { if ((pruef -= dt) > 0) return; pruef = 1; const n = cars.filter(c => c.wait > 9).length; laune = clamp(laune + (n > 2 ? -.03 : n > 1 ? -.01 : n ? .003 : .012), .5, 1.25); };
const sim = dt => {
  time += dt; nodes.forEach(n => stepNode(n, dt)); stepTrain(dt); stepChain(dt); stepMuseum(dt); stepAir(dt); stepFolk(dt); stepLeben(dt); stepBoote(dt); stepLaune(dt);
  lauf += dt; if ((nextCar -= dt) < 0 && cars.length < autos()) { nextCar = 1.2 + Math.random() * 1.4; spawn(); }
  if (callFire) { const s = spawns.find(l => l.axis === 1 && l.dz > 0 && l.end.x === 22); if (spawn('fire', s)) callFire = false; }
  for (const l of lanes) for (let i = 0; i < l.cars.length; i++) stepCar(l.cars[i], i, dt);
  for (const l of ways) for (let i = 0; i < l.cars.length; i++) stepCar(l.cars[i], i, dt);
  for (const c of cars.slice()) { if (!c.e) continue; moveOn(c); if (!c.e) continue; if (c.go && c.e === c.go.to && c.s > c.len / 2 - over(c.go.node) - .1) { c.go.node.occ.delete(c); c.go = null; } }
};
// Bildtakt: Schafft das Gerät die vollen Bilder nicht sicher, läuft das Spiel in ruhigen 30 statt zu schwanken.
// Erst wenn auch die 30 nicht reichen, sinkt die Schärfe. Ab und zu, und nach dem ersten Antippen, probiert es wieder das volle Tempo.
let last = 0, frames = 0, sum = 0, warm = 0, slow = 0, takt = 0, probe = 25, warte = 25, getippt = false, arbeit = 0;
addEventListener('pointerup', () => { if (!getippt) { getippt = true; probe = Math.min(probe, 1); } }, { signal: ENDE.signal });
const loop = now => {
  if (dead) return; requestAnimationFrame(loop); if (!WAHL.hidden || !ELTERN.hidden) { last = now; return; }   // Pause, solange die Städte-Auswahl offen ist
  const ms = now - last; if (takt && ms < takt - 4) return; last = now; if (ms > 400) return;
  const dt = Math.min(ms / 1000, .05), t0 = performance.now();
  if (dt > .025) { sim(dt / 2); sim(dt / 2); } else sim(dt);
  draw(dt); arbeit += performance.now() - t0;
  frames++; sum += ms;
  if (sum >= 1000) {
    const fps = frames * 1000 / sum, ar = arbeit / frames; frames = sum = arbeit = 0;
    if (EINST.bilder) $('fps').textContent = `${Math.round(fps)} Bilder/s · Rechnen ${ar.toFixed(1)} ms · Schärfe ${Math.round(quality * 100)} %`;
    if (++warm < 3) return;
    if (!takt) { slow = fps < 52 ? slow + 1 : 0; if (slow >= 2) { takt = 33.3; slow = 0; warm = 1; probe = warte; warte *= 3; } }
    else {
      slow = fps < 26 ? slow + 1 : 0;
      if (slow >= 2 && STEPS.length) { vorher = vorher || fps; quality = STEPS.shift(); slow = 0; warm = 1; renderer.setPixelRatio(quality); }
      else if (slow >= 2 && vorher) { if (fps < vorher * 1.15) { quality = voll; renderer.setPixelRatio(quality); } vorher = 0; slow = -1e9; }
      else if (fps > 28 && --probe < 0) { takt = 0; warm = 1; }
    }
  }
};
size();
site.rest = 1e9; for (let i = 0; i < 320; i++) sim(.05); site.rest = 1; lauf = MERK[ORT] ? MERK[ORT].lauf : 0; // Verkehr läuft schon, die Baustelle ist noch leer
//                    // Stadt ist beim Öffnen schon belebt
train.on || (train.rest = Math.min(train.rest, 2));
draw(0);
setTimeout(() => { $('load').style.opacity = 0; }, 60);
window.stadt = { autos, laune: () => laune, gebaut: () => gebaut, EINST, poseOf, abstand, seatHelper, spare, fahrt: FAHRT, kueste: KUESTE, ORTE, ort: () => O, giveEye, seatEye, crowd, giveClock, seatClock, seat, folk, bays, site, yard, museum, plots, air, name: () => site.bau.name, heads, nodes, cars, train, rail, sim, draw, flip, renderer, view, keep, lanes, ways, cam, startTrain, T };
requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });
// Fertige Bauwerke, Ausstellung und Helfer bleiben beim Wechsel erhalten, solange das Spiel offen ist
{ const m = MERK[ORT]; if (m) { m.plots.forEach((k, i) => { if (!k) return; const o = newBau(k), p = plots[i]; pack(o); o.g.position.set(p.x, p.y, p.z); if (o.dreh) o.dreh.visible = true; o.extra.forEach(e => { e.m.visible = true; }); p.bau = o; p.age = ++ages; }); for (const k in m.fertig) { const q = ORTE[k]; if (!m.fertig[k] || q === O) continue; const o = newBau(m.fertig[k]); pack(o); o.g.position.set(q.LOT.x, 0, q.LOT.z); if (o.dreh) o.dreh.visible = true; o.extra.forEach(e => { e.m.visible = true; }); q.fertig = o; } museum.show.forEach((q, i) => { if (m.show[i]) { q.dino = m.show[i]; q.age = ++museum.n; } }); given = m.given; gebaut = m.gebaut; queue.push(...m.queue); Object.assign(spare, m.spare); m.helfer.forEach(([i, k, fast]) => { if (k === 'uhr') nodes[i].clock = { fast, t: PERIOD[fast ? 1 : 0] }; else nodes[i].eye = neuesAuge(); }); showTray(); } }
const wechsel = ziel => { if (dead) return; wake(); sound('tap'); if (ziel === ORT) return;
  MERK[ORT] = { lauf, gebaut, fertig: Object.fromEntries(Object.entries(ORTE).map(([k, q]) => [k, q.fertig && !q.holt ? q.fertig.name : null])), plots: plots.map(p => p.bau && p.bau.name), show: museum.show.map(q => q.dino), given, queue: queue.slice(), spare: { ...spare }, helfer: nodes.flatMap((n, i) => n.clock ? [[i, 'uhr', n.clock.fast]] : n.eye ? [[i, 'auge']] : []) };
  const o = air.q.concat(air.job || []).find(j => j.plot); if (o) MERK[ORT].plots[plots.indexOf(o.plot)] = o.name;
  $('load').textContent = KIT.STAEDTE[ziel].name; $('load').style.opacity = 1;
  setTimeout(() => { dead = true; ENDE.abort(); scene.traverse(m => { m.geometry && m.geometry.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); starte(ziel); }, 550); };
// Zahnrad: erst nach zwei Sekunden Halten geht das Menü auf, damit Kinder nicht aus Versehen hineingeraten
{ const z = $('zahnrad'); let uhr = 0; const los = () => { clearTimeout(uhr); uhr = 0; z.classList.remove('haelt'); }, auf = () => { los(); if (dead) return; openMenu(null); eltern(); };
  z.addEventListener('pointerdown', e => { e.preventDefault(); wake(); los(); z.classList.add('haelt'); uhr = setTimeout(auf, 2000); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) z.addEventListener(k, los);
  z.addEventListener('contextmenu', e => e.preventDefault()); z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auf(); } }); }
$('bCity').onclick = () => { if (dead) return; wake(); sound('tap'); openMenu(null); waehlen(ORT, wechsel); };
$('bTrain').querySelector(HAF ? '.zug' : '.schiff').remove(); if (HAF) $('bTrain').setAttribute('aria-label', 'Schiff rufen');
$('bSnd').classList.toggle('off', !loud); $('bSnd').setAttribute('aria-pressed', loud);
$('load').textContent = CITY.name;
};
// Menü für Erwachsene
const ELTERN = document.getElementById('eltern');
const eltern = () => { for (const b of ELTERN.querySelectorAll('[data-k]')) { const v = EINST[b.dataset.k]; b.setAttribute('aria-pressed', String(v) === b.dataset.v); } ELTERN.hidden = false; };
for (const b of ELTERN.querySelectorAll('[data-k]')) b.onclick = () => { const { k, v } = b.dataset; EINST[k] = v === 'true' ? true : v === 'false' ? false : +v; try { localStorage.setItem('ampelstadt', JSON.stringify(EINST)); } catch (_) {} const f = document.getElementById('fps'); if (f) f.hidden = !EINST.bilder; eltern(); };
document.getElementById('elternZu').onclick = () => { ELTERN.hidden = true; }; ELTERN.onclick = e => { if (e.target === ELTERN) ELTERN.hidden = true; };
// Städte-Auswahl: Bilder antippen. Beim Start und über den Städte-Knopf; mit einem Zusatz am Link (#hafen, #uhr …) geht es gleich los.
const WAHL = document.getElementById('wahl'), KARTEN_BOX = document.getElementById('karten');
let gewaehlt = null;
const waehlen = (jetzt, fertig) => { gewaehlt = fertig; WAHL.classList.toggle('start', !jetzt); document.getElementById('wahlZu').hidden = !jetzt; for (const b of KARTEN_BOX.children) b.setAttribute('aria-pressed', b.dataset.ort === jetzt); WAHL.hidden = false; };
for (const [ort, st] of Object.entries(KARTEN)) { const b = document.createElement('button'), im = new Image(), t = document.createElement('span'); b.dataset.ort = ort; im.src = st.bild; im.alt = ''; im.draggable = false; t.textContent = st.name; b.append(im, t); b.onclick = () => { if (WAHL.hidden) return; WAHL.hidden = true; gewaehlt(ort); }; KARTEN_BOX.append(b); }
document.getElementById('wahlZu').onclick = () => { WAHL.hidden = true; };
if (location.hash.length > 1) starte(KARTEN[location.hash.slice(1)] ? location.hash.slice(1) : 'stadt');
else waehlen(null, ort => { document.getElementById('load').textContent = KARTEN[ort].name; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } setTimeout(() => starte(ort), 60); });
