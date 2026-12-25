/* Zugspiel – 3D-Film. Global `Film` (mount / play / stop). three.js r160 (global THREE), ES5-Stil.
   Datengetrieben: spielt result.events (Sim.run) auf einer "endlosen Strecke" ab. */
(function (root) {
  'use strict';
  
  var W = 1280, H = 800;
  var FONT = '"Baloo 2","Trebuchet MS",system-ui,sans-serif';
  var V3 = THREE.Vector3, M4 = THREE.Matrix4;
  var STEP = 160;               // Streckeneinheiten je Fahrstunde
  var PLAT_TOP = 0.95;
  var CAP = 320;                // Kisten je Sorte
  var CK = { orange: 'o', juice: 'j', banana: 'b', bananajuice: 'bj' };
  var CNAME = { orange: 'Orangen', juice: 'Orangensaft', banana: 'Bananen', bananajuice: 'Bananensaft' };
  var SWX = 24, SWC = 17, SID = 4.8;      // Abstell-Gleis: Abstand vor dem Anhänge-Platz, seitlicher Versatz

  /* ---------- kleine Helfer ---------- */
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sst(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function tex(w, h, draw, rx, ry) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    t.anisotropy = 4; return t;
  }
  function rr(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
  }
  function prof(u) { // Trapez: beschleunigen, fahren, bremsen
    var a = 0.2, v = 1 / (1 - a);
    if (u <= 0) return 0; if (u >= 1) return 1;
    if (u < a) return v * u * u / (2 * a);
    if (u > 1 - a) { var w = 1 - u; return 1 - v * w * w / (2 * a); }
    return v * a / 2 + v * (u - a);
  }

  /* ---------- Geometrie zusammenführen (Vertex-Farben) ---------- */
  var _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new V3(), _s = new V3();
  function MB() { this.parts = []; }
  MB.prototype.put = function (g, x, y, z, col, rx, ry, rz, sx, sy, sz) {
    var m = new M4(); _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    m.compose(_p.set(x, y, z), _q, _s.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
    this.parts.push([g, m, new THREE.Color(col)]); return this;
  };
  MB.prototype.box = function (w, h, d, x, y, z, col, ry) { return this.put(new THREE.BoxGeometry(w, h, d), x, y, z, col, 0, ry || 0, 0); };
  MB.prototype.cyl = function (r, len, x, y, z, col, ax, seg, r2) {
    var g = new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 12);
    return this.put(g, x, y, z, col, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? -Math.PI / 2 : 0);
  };
  MB.prototype.sph = function (r, x, y, z, col, sx, sy, sz, seg) {
    return this.put(new THREE.SphereGeometry(r, seg || 12, Math.max(6, (seg || 12) - 4)), x, y, z, col, 0, 0, 0, sx, sy, sz);
  };
  MB.prototype.prism = function (len, w, h, apex, x, y, z, col, ry) { return this.put(prismGeo(len, w, h, apex), x, y, z, col, 0, ry || 0, 0); };
  MB.prototype.geo = function () {
    var pos = [], nor = [], col = [], idx = [], off = 0, v = new V3(), nm = new THREE.Matrix3();
    this.parts.forEach(function (q) {
      var g = q[0], m = q[1], c = q[2], pa = g.attributes.position, na = g.attributes.normal, i;
      nm.getNormalMatrix(m);
      for (i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
      if (g.index) { for (i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); }
      else { for (i = 0; i < pa.count; i++) idx.push(i + off); }
      off += pa.count; g.dispose();
    });
    var G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    G.setIndex(idx); this.parts = []; return G;
  };
  function prismGeo(len, w, h, apex) {
    var L = len / 2, cz = (apex || 0) * w, p = [];
    var A0 = [-L, 0, -w / 2], B0 = [-L, 0, w / 2], C0 = [-L, h, cz], A1 = [L, 0, -w / 2], B1 = [L, 0, w / 2], C1 = [L, h, cz];
    [[A0, B0, C0], [A1, C1, B1], [A0, A1, B1], [A0, B1, B0], [B0, B1, C1], [B0, C1, C0], [C0, C1, A1], [C0, A1, A0]].forEach(function (t) { t.forEach(function (v) { p.push(v[0], v[1], v[2]); }); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }

  /* ---------- Zustand ---------- */
  var R = null;        // statische Welt (Renderer etc.)
  var S = null;        // aktueller Film
  var mounted = false, noGL = false;
  var rafId = 0, looping = false, hold = false, lastNow = 0;
  var reduced = false;
  var GEO = {};        // zwischengespeicherte Fahrzeug-Geometrien
  var boardCache = {};

  /* ---------- Tageszeit ---------- */
  var KEYS = [
    { h: 0, hor: 0x2a3a66, zen: 0x0a1330, sun: 0x9fb4ff, si: 0.7, hs: 0x7f93d8, hg: 0x2e3858, hi: 0.7, el: 0.55 },
    { h: 2, hor: 0xf0a27c, zen: 0x3b4f8d, sun: 0xffb27a, si: 0.8, hs: 0xb7a8c9, hg: 0x5d5648, hi: 0.55, el: 0.07 },
    { h: 4, hor: 0xf9d3a8, zen: 0x6a97d3, sun: 0xffd9a8, si: 1.05, hs: 0xc4d4f2, hg: 0x6d6a48, hi: 0.7, el: 0.3 },
    { h: 7, hor: 0xd5e6f3, zen: 0x4f87cc, sun: 0xffeccc, si: 1.25, hs: 0xc9dbff, hg: 0x6d6a48, hi: 0.8, el: 0.6 },
    { h: 12, hor: 0xcfe6f6, zen: 0x3f7fd0, sun: 0xfff3d9, si: 1.4, hs: 0xc9dbff, hg: 0x6d6a48, hi: 0.85, el: 1.0 }
  ];
  var _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color(), _c4 = new THREE.Color();
  function keyLerp(h, name, out) {
    var i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
    var a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a.h) / (b.h - a.h), 0, 1);
    return out.set(a[name]).lerp(_c2.set(b[name]), t);
  }
  function keyNum(h, name) {
    var i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++;
    var a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a.h) / (b.h - a.h), 0, 1); return lerp(a[name], b[name], t);
  }
  function applyTime(h) {
    var hor = keyLerp(h, 'hor', _c3), zen = keyLerp(h, 'zen', _c4);
    R.skyU.hor.value.copy(hor); R.skyU.zen.value.copy(zen);
    R.scene.fog.color.copy(hor); R.renderer.setClearColor(hor, 1);
    keyLerp(h, 'sun', R.sunL.color); R.sunL.intensity = Math.PI * keyNum(h, 'si');
    keyLerp(h, 'hs', R.hemi.color); keyLerp(h, 'hg', R.hemi.groundColor); R.hemi.intensity = Math.PI * keyNum(h, 'hi');
    var ang = keyNum(h, 'el') * 1.35;
    R.sunDir.set(Math.cos(ang) * 0.9, Math.sin(ang), Math.cos(ang) * 0.45).normalize();
    R.starMat.opacity = 1 - sst(0.8, 3.2, h);
    R.sunSpr.material.opacity = sst(1.4, 3.2, h);
    R.sunSpr.material.color.copy(R.sunL.color);
  }

  /* ---------- Icons fürs HUD (aus dem Mockup) ---------- */
  var BAN = '<path d="M-18,-14 C-17,7 0,19 18,6 C22,3 20,-2 16,0 C4,7 -8,2 -9,-15 Z" fill="#FFD92E" stroke="#8A6A12" stroke-width="2" stroke-linejoin="round"/><path d="M-9,-15 C-7,-3 0,3 8,4" fill="none" stroke="#E0A800" stroke-width="2" stroke-linecap="round"/><path d="M-18,-14 L-14,-23 L-8,-20 L-9,-15 Z" fill="#7A8F2A" stroke="#4A5A18" stroke-width="1.5" stroke-linejoin="round"/><circle cx="18" cy="2" r="2.2" fill="#4A3A12"/>';
  var IC = {
    orange: ['-24 -28 48 48', '<circle cx="0" cy="-2" r="15" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="5.25" cy="-17" rx="6.75" ry="3.3" fill="#5FB35A"/>'],
    juice: ['-24 -28 48 48', '<g transform="scale(1.5)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#4FD1B5"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/></g>'],
    banana: ['-24 -28 48 48', BAN],
    bananajuice: ['-24 -28 48 48', '<g transform="scale(1.5)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#6AB04C"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/><path d="M-5,2 q5,3 10,-2" fill="none" stroke="#E0A800" stroke-width="1.6" stroke-linecap="round"/></g>'],
    arrow: ['0 0 40 24', '<path d="M3,12 H33 M24,4 l10,8 l-10,8" fill="none" stroke="#0E1730" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'],
    check: ['0 0 24 24', '<path d="M4,13 l5,5 l11,-12" fill="none" stroke="#FFF7E6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'],
    star: ['0 0 48 48', '<path d="M24,3 l6.5,13.5 l14.5,2 l-10.5,10.3 l2.5,14.7 l-13,-7 l-13,7 l2.5,-14.7 l-10.5,-10.3 l14.5,-2 z" fill="#FFC94A" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/>'],
    star0: ['0 0 48 48', '<path d="M24,3 l6.5,13.5 l14.5,2 l-10.5,10.3 l2.5,14.7 l-13,-7 l-13,7 l2.5,-14.7 l-10.5,-10.3 l14.5,-2 z" fill="#D9D2C0" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/>'],
    steam: ['-6 -82 130 86', '<rect x="-4" y="-78" width="50" height="9" rx="4" fill="#0E1730"/><rect x="0" y="-70" width="42" height="56" rx="6" fill="#E5484D"/><rect x="8" y="-62" width="24" height="20" rx="4" fill="#FFC94A"/><rect x="34" y="-52" width="68" height="36" rx="12" fill="#E5484D"/><rect x="78" y="-70" width="13" height="20" rx="2" fill="#0E1730"/><rect x="74" y="-74" width="21" height="7" rx="3" fill="#0E1730"/><circle cx="104" cy="-36" r="6" fill="#FFC94A" stroke="#0E1730" stroke-width="2"/><rect x="-2" y="-20" width="108" height="9" rx="3" fill="#0E1730"/><circle cx="16" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="50" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="84" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>'],
    diesel: ['-6 -82 130 86', '<rect x="0" y="-58" width="116" height="38" rx="12" fill="#1F5FA6" stroke="#0E1730" stroke-width="2"/><rect x="74" y="-66" width="36" height="22" rx="6" fill="#DFE6EE" stroke="#0E1730" stroke-width="2"/><rect x="84" y="-62" width="20" height="12" rx="3" fill="#2A3A4A"/><rect x="12" y="-66" width="46" height="9" rx="3" fill="#DFE6EE" stroke="#0E1730" stroke-width="2"/><circle cx="92" cy="-72" r="5" fill="#FF8A3D"/><rect x="-2" y="-22" width="120" height="8" rx="3" fill="#0E1730"/><circle cx="24" cy="-10" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="46" cy="-10" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="76" cy="-10" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="98" cy="-10" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>'],
    wagon: ['-10 -56 110 62', '<rect x="2" y="-48" width="86" height="34" rx="5" fill="#C98B4B" stroke="#0E1730" stroke-width="2"/><path d="M24,-48 v34 M45,-48 v34 M66,-48 v34" stroke="#0E1730" stroke-width="2" opacity=".45"/><rect x="-8" y="-20" width="106" height="6" rx="3" fill="#0E1730"/><circle cx="20" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="70" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>'],
    load: ['-10 -110 110 114', '<circle cx="45" cy="-92" r="11" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="48.85" cy="-103" rx="4.95" ry="2.42" fill="#5FB35A"/><path d="M45,-76 v12 M37,-70 l8,8 l8,-8" fill="none" stroke="#0E1730" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="2" y="-48" width="86" height="34" rx="5" fill="#C98B4B" stroke="#0E1730" stroke-width="2"/><rect x="-8" y="-20" width="106" height="6" rx="3" fill="#0E1730"/><circle cx="20" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="70" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>'],
    juicing: ['-30 -30 60 60', '<circle cx="-14" cy="0" r="10" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="-10.5" cy="-10" rx="4.5" ry="2.2" fill="#5FB35A"/><path d="M0,0 h8 M5,-5 l5,5 l-5,5" fill="none" stroke="#0E1730" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(20 2) scale(1.1)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#4FD1B5"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/></g>'],
    loadB: ['-10 -110 110 114', '<g transform="translate(45 -91) scale(.62)">' + BAN + '</g><path d="M45,-76 v12 M37,-70 l8,8 l8,-8" fill="none" stroke="#0E1730" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="2" y="-48" width="86" height="34" rx="5" fill="#C98B4B" stroke="#0E1730" stroke-width="2"/><rect x="-8" y="-20" width="106" height="6" rx="3" fill="#0E1730"/><circle cx="20" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="70" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>'],
    juicingB: ['-30 -30 60 60', '<g transform="translate(-14 2) scale(.62)">' + BAN + '</g><path d="M0,0 h8 M5,-5 l5,5 l-5,5" fill="none" stroke="#0E1730" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(20 2) scale(1.1)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#6AB04C"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/></g>'],
    juicingM: ['-34 -30 68 60', '<circle cx="-22" cy="-12" r="8" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><g transform="translate(-22 10) scale(.4)">' + BAN + '</g><path d="M-8,0 h7 M-4,-4 l4,4 l-4,4" fill="none" stroke="#0E1730" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(10 2) scale(.85)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#4FD1B5"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/></g><g transform="translate(25 4) scale(.85)"><rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFE14A" stroke="#A88A1A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#6AB04C"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/></g>'],
    link: ['0 0 60 40', '<rect x="2" y="10" width="22" height="18" rx="3" fill="#C98B4B" stroke="#0E1730" stroke-width="2.5"/><rect x="36" y="10" width="22" height="18" rx="3" fill="#C98B4B" stroke="#0E1730" stroke-width="2.5"/><path d="M24,19 h12" stroke="#FFC94A" stroke-width="6" stroke-linecap="round"/>'],
    back: ['0 0 60 60', '<path d="M44,12 L20,30 L44,48 z" fill="#0E1730"/><rect x="12" y="12" width="7" height="36" rx="2" fill="#0E1730"/>'],
    alert: ['0 0 48 48', '<circle cx="24" cy="24" r="21" fill="#E5484D" stroke="#0E1730" stroke-width="3"/><rect x="21" y="10" width="6" height="19" rx="3" fill="#FFF7E6"/><circle cx="24" cy="36" r="3.6" fill="#FFF7E6"/>']
  };
  function ic(n, w, h) { var d = IC[n]; return '<svg aria-hidden="true" viewBox="' + d[0] + '" width="' + w + '" height="' + (h || w) + '" style="display:block;flex:none">' + d[1] + '</svg>'; }
  function cc(letter, sz) {
    return '<span style="display:inline-flex;align-items:center;justify-content:center;width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;background:#FFC94A;border:3px solid #0E1730;box-sizing:border-box;font-size:' + Math.round(sz * 0.55) + 'px;font-weight:800;color:#0E1730;flex:none">' + letter + '</span>';
  }
  function cargoIcon(c, w) { return ic(c === 'juice' ? 'juice' : c === 'banana' ? 'banana' : c === 'bananajuice' ? 'bananajuice' : 'orange', w); }

  /* ---------- Mount ---------- */
  function mount(container) {
    if (mounted) return;
    mounted = true;
    try { reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduced = false; }
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    var wrap = document.createElement('div');
    wrap.className = 'fm-root';
    wrap.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;background:#9ab9e3;font-family:' + FONT + ';color:#0E1730;user-select:none;-webkit-user-select:none;touch-action:manipulation';
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    wrap.appendChild(canvas);
    var hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H + 'px;transform-origin:0 0;pointer-events:none';
    wrap.appendChild(hud);
    container.appendChild(wrap);
    R = { container: container, wrap: wrap, canvas: canvas, hud: hud };
    // HUD an Containergröße anpassen (Host skaliert per CSS-Transform; wir füllen die 1280x800-Bühne)
    hud.style.width = W + 'px'; hud.style.height = H + 'px';
    R.fit = function () {
      var cw = wrap.clientWidth || W, ch = wrap.clientHeight || H, sc = Math.min(cw / W, ch / H);
      hud.style.transform = 'scale(' + sc + ')';
    };
    R.fit();
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      noGL = true;
      var m = document.createElement('div');
      m.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:#0E1730;text-align:center;padding:40px';
      m.textContent = 'Dieser Browser kann die 3D-Grafik nicht zeigen.';
      wrap.appendChild(m); R.noGLMsg = m; buildHud(); return;
    }
    R.renderer = renderer;
    
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    R.pr = Math.min(root.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(R.pr); renderer.setSize(W, H, false);
    R.scene = new THREE.Scene();
    R.scene.fog = new THREE.Fog(0xe7c7a4, 140, 1300);
    R.camera = new THREE.PerspectiveCamera(38, W / H, 3, 3500);
    buildStatic();
    buildHud();
    if (root.addEventListener) root.addEventListener('resize', function () { if (R.fit) R.fit(); });
    if (root.ResizeObserver) { try { new root.ResizeObserver(function () { R.fit(); }).observe(wrap); } catch (e) {} }
  }

  /* ---------- statische Welt: Himmel, Licht, Boden, geteilte Meshes ---------- */
  function buildStatic() {
    var scene = R.scene, i;
    // Himmel (Farbverlauf per Shader, folgt der Kamera)
    R.skyU = { hor: { value: new THREE.Color(0xe7c7a4) }, zen: { value: new THREE.Color(0x4d74b8) } };
    var sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({
      uniforms: R.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 hor; uniform vec3 zen; varying float vY; void main(){ float t = pow(clamp(vY,0.0,1.0),0.55); gl_FragColor = vec4(mix(hor,zen,t),1.0); }'
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); R.sky = sky;
    // Sterne
    var sp = [], rn = rng(7);
    for (i = 0; i < 260; i++) { var a = rn() * 6.283, b = Math.acos(rn() * 0.92 + 0.08), r = 2800; sp.push(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r); }
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    R.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
    R.stars = new THREE.Points(sg, R.starMat); R.stars.frustumCulled = false; scene.add(R.stars);
    // Sonne
    R.sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex(256, 256, function (x) {
        var g = x.createRadialGradient(128, 128, 8, 128, 128, 128);
        g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.12, 'rgba(255,236,180,.95)'); g.addColorStop(0.4, 'rgba(255,205,130,.3)'); g.addColorStop(1, 'rgba(255,200,120,0)');
        x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      }), transparent: true, fog: false, depthWrite: false
    }));
    R.sunSpr.scale.set(900, 900, 1); scene.add(R.sunSpr);
    R.sunDir = new V3(0.9, 0.3, 0.45).normalize();
    // Licht
    R.hemi = new THREE.HemisphereLight(0xc9dbff, 0x6d6a48, 0.8); scene.add(R.hemi);
    R.sunL = new THREE.DirectionalLight(0xffe0b0, 1.2); R.sunL.castShadow = true;
    R.sunL.shadow.mapSize.set(1024, 1024);
    var sc = R.sunL.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 10; sc.far = 500; sc.updateProjectionMatrix();
    R.sunL.shadow.bias = -0.0012; R.sunL.shadow.normalBias = 0.06; scene.add(R.sunL); scene.add(R.sunL.target);
    // Boden
    R.groundTex = tex(256, 256, function (x, w, h) {
      var cols = ['#5d803c', '#86a557', '#7a9a4e', '#648a45'], rn2 = rng(3);
      x.fillStyle = '#6f9148'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 5000; i++) { x.fillStyle = cols[(rn2() * 4) | 0]; x.globalAlpha = 0.25 + rn2() * 0.5; var s = 1 + rn2() * 3; x.fillRect(rn2() * w, rn2() * h, s, s); }
    }, 1000, 1000);
    R.ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: R.groundTex, roughness: 0.95 }));
    R.ground.rotation.x = -Math.PI / 2; R.ground.receiveShadow = true; scene.add(R.ground);
    R.ballastTex = tex(256, 256, function (x, w, h) {
      var cols = ['#6f6c68', '#a9a59c', '#5c5955', '#b9b2a4'], rn2 = rng(5);
      x.fillStyle = '#8d8a84'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 9000; i++) { x.fillStyle = cols[(rn2() * 4) | 0]; x.globalAlpha = 0.3 + rn2() * 0.5; var s = 1 + rn2() * 3; x.fillRect(rn2() * w, rn2() * h, s, s); }
    });
    R.ballastTex.wrapS = R.ballastTex.wrapT = THREE.RepeatWrapping;
    R.mat = {
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      ballast: new THREE.MeshStandardMaterial({ map: R.ballastTex, roughness: 1, side: THREE.DoubleSide }),
      sleeper: new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: 0.9 }),
      rail: new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.3, metalness: 0.85 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x4f3a28, roughness: 0.9 }),
      crown: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
      pole: new THREE.MeshStandardMaterial({ color: 0x3b3027, roughness: 0.9 }),
      field: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      birch: new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9 }),
      water: new THREE.MeshStandardMaterial({ color: 0x4aa3d8, roughness: 0.18, metalness: 0.1, emissive: 0x0b2a46, emissiveIntensity: 0.6 }),
      shore: new THREE.MeshStandardMaterial({ color: 0xcdbf8a, roughness: 1 }),
      hill: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
    };
    R.geoTrunk = new THREE.CylinderGeometry(0.22, 0.32, 3, 6);
    R.geoCrown = new THREE.IcosahedronGeometry(1, 1);
    R.geoCone = new THREE.ConeGeometry(1, 1, 7, 1);
    R.geoSmall = new THREE.IcosahedronGeometry(1, 0);
    R.geoSleeper = new THREE.BoxGeometry(0.26, 0.14, 2.5);
    R.geoPole = new THREE.CylinderGeometry(0.11, 0.13, 7.5, 6);
    R.geoArm = new THREE.BoxGeometry(0.1, 0.1, 1.6);

    // Kisten (instanziert)
    var cb = new MB();
    cb.box(2.2, 0.75, 1.2, 0, -0.175, 0, 0x9a6b3a);
    [-0.7, 0, 0.7].forEach(function (x) { cb.box(0.12, 0.8, 1.26, x, -0.175, 0, 0xa66a30); });
    cb.box(2.25, 0.08, 1.25, 0, 0.2, 0, 0xa66a30);
    var gx = [-0.82, -0.27, 0.27, 0.82];
    gx.forEach(function (x) { [-0.32, 0.32].forEach(function (z) { cb.sph(0.31, x, 0.47, z, 0xf26500, 1, 1, 1, 10); }); });
    [-0.27, 0.27].forEach(function (x) { cb.sph(0.3, x, 0.7, 0, 0xff7a00, 1, 1, 1, 10); });
    cb.sph(0.08, 0.1, 0.9, 0.0, 0x5fb35a, 1.6, 0.5, 1, 6);
    var jb = new MB();
    jb.box(2.2, 0.55, 1.2, 0, -0.275, 0, 0xc98b4b);
    [-0.7, 0, 0.7].forEach(function (x) { jb.box(0.12, 0.6, 1.26, x, -0.275, 0, 0xa66a30); });
    gx.forEach(function (x) { [-0.3, 0.3].forEach(function (z) {
      jb.cyl(0.2, 0.62, x, 0.0, z, 0xff8a1d, 'y', 8); jb.cyl(0.07, 0.3, x, 0.46, z, 0xdff3e8, 'y', 6); jb.cyl(0.1, 0.09, x, 0.64, z, 0x4fd1b5, 'y', 6);
    }); });
    // Bananen-Kiste: helle Kiste, zwei große gelbe Bananen-Büschel (Hände) mit Stiel
    var bb = new MB(), tan = 0xf0d98a, grn = 0xc9a24a, bya = [0xffd91c, 0xffe14a, 0xffcf12, 0xffe030];
    bb.box(2.2, 0.75, 1.2, 0, -0.175, 0, tan);
    [-0.7, 0, 0.7].forEach(function (x) { bb.box(0.12, 0.8, 1.26, x, -0.175, 0, grn); });
    bb.box(2.25, 0.08, 1.25, 0, 0.2, 0, grn);
    [[0.95, -1, 0.26, 0], [-0.95, 1, 0.52, 1]].forEach(function (h) {
      bb.box(0.34, 0.34, 0.62, h[0], h[2] - 0.02, 0, 0x6f7f2c);
      for (var j = 0; j < 6; j++) {
        var phi = (j - 2.5) * 0.16, Rb = 1.25, amax = 0.85, np = 5, pts = [], k;
        for (k = 0; k <= np; k++) {
          var a = amax * k / np, lx = Rb * Math.sin(a), ly = Rb * (1 - Math.cos(a)) * 0.9 + (j & 1) * 0.12 + 0.12;
          pts.push(new V3(h[0] + h[1] * (lx * Math.cos(phi)), h[2] + ly, -h[1] * lx * Math.sin(phi) + (j - 2.5) * 0.1));
        }
        for (k = 0; k < np; k++) {
          var rr0 = k === 0 ? 0.12 : 0.24 - (k > 3 ? 0.07 : 0), rr1 = k === np - 1 ? 0.07 : (k + 1 > 3 ? 0.17 : 0.24);
          bb.put(segGeo(pts[k], pts[k + 1], rr0, rr1, 5), 0, 0, 0, k === 0 ? 0x9ab13e : (k === np - 1 ? 0x5a4515 : bya[(j + h[3]) & 3]));
        }
      }
    });
    function juiceCrate(m, bottle, neck, cap, label) {
      m.box(2.2, 0.55, 1.2, 0, -0.275, 0, tan);
      [-0.7, 0, 0.7].forEach(function (x) { m.box(0.12, 0.6, 1.26, x, -0.275, 0, grn); });
      gx.forEach(function (x) { [-0.3, 0.3].forEach(function (z) {
        m.cyl(0.2, 0.62, x, 0.0, z, bottle, 'y', 8); m.cyl(0.07, 0.3, x, 0.46, z, neck, 'y', 6); m.cyl(0.1, 0.09, x, 0.64, z, cap, 'y', 6);
        if (label) m.cyl(0.212, 0.24, x, 0.02, z, label, 'y', 8);
      }); });
    }
    var bj = new MB(); juiceCrate(bj, 0xffd92e, 0xf2f6d8, 0x6ab04c, 0xfff7e6);
    R.crate = {
      o: new THREE.InstancedMesh(cb.geo(), R.mat.matte, CAP), j: new THREE.InstancedMesh(jb.geo(), R.mat.matte, CAP),
      b: new THREE.InstancedMesh(bb.geo(), R.mat.matte, CAP), bj: new THREE.InstancedMesh(bj.geo(), R.mat.matte, CAP)
    };
    ['o', 'j', 'b', 'bj'].forEach(function (k) { var m = R.crate[k]; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); });

    // Räder (instanziert, ein Draw-Call für den ganzen Zug)
    var wb = new MB();
    wb.cyl(1, 0.2, 0, 0, 0, 0xffffff, 'z', 20); wb.cyl(0.2, 0.3, 0, 0, 0, 0x555a60, 'z', 10);
    wb.put(new THREE.TorusGeometry(0.95, 0.08, 6, 24), 0, 0, 0, 0xcfd3d9);
    for (i = 0; i < 6; i++) wb.box(1.8, 0.1, 0.24, 0, 0, 0, 0xe8e2d0, 0, 0).parts[wb.parts.length - 1][1].multiply(new M4().makeRotationZ(i * Math.PI / 6));
    wb.box(0.5, 0.3, 0.3, 0.55, 0, 0, 0x777c82);
    R.wheels = new THREE.InstancedMesh(wb.geo(), R.mat.metal, 140);
    R.wheels.setColorAt(0, new THREE.Color(1, 1, 1));
    R.wheels.frustumCulled = false; R.wheels.castShadow = true; R.wheels.count = 0; scene.add(R.wheels);

    // Arbeiter
    R.workers = [];
    var wcols = [0xffb020, 0x3dbb6c, 0xffb020, 0x4fb0e8, 0xffb020, 0xe5484d, 0xffb020, 0x3dbb6c];
    function workerGeo(carry, vest) {
      var b = new MB();
      b.box(0.62, 0.78, 0.9, 0, 1.25, 0, 0x2f5fb0).box(0.66, 0.5, 0.94, 0, 1.3, 0, vest);
      b.sph(0.23, 0, 1.9, 0, 0xf1c9a0, 1, 1, 1, 10).sph(0.25, 0, 1.97, 0, 0xffd23f, 1, 0.55, 1, 10);
      if (carry) { b.box(0.7, 0.2, 0.2, 0.42, 1.6, 0.5, 0x2f5fb0, 0).box(0.7, 0.2, 0.2, 0.42, 1.6, -0.5, 0x2f5fb0, 0); }
      else { b.box(0.22, 0.7, 0.2, 0, 1.2, 0.58, 0x2f5fb0).box(0.22, 0.7, 0.2, 0, 1.2, -0.58, 0x2f5fb0); }
      return b.geo();
    }
    var legG = new THREE.BoxGeometry(0.3, 0.9, 0.34); legG.translate(0, -0.45, 0);
    var legMat = new THREE.MeshStandardMaterial({ color: 0x2a3a5c, roughness: 0.9 });
    R.workerBodyFree = []; R.workerBodyCarry = [];
    for (i = 0; i < 8; i++) {
      var g = new THREE.Group();
      var bf = workerGeo(false, wcols[i]), bc = workerGeo(true, wcols[i]);
      var body = new THREE.Mesh(bf, R.mat.matte); body.castShadow = true;
      var l1 = new THREE.Mesh(legG, legMat), l2 = new THREE.Mesh(legG, legMat);
      l1.position.set(0, 0.9, 0.2); l2.position.set(0, 0.9, -0.2); l1.castShadow = l2.castShadow = true;
      g.scale.setScalar(1.25); g.add(body, l1, l2); g.visible = false; scene.add(g);
      R.workers.push({ g: g, body: body, bf: bf, bc: bc, l1: l1, l2: l2, pos: new V3(), prev: new V3(), vis: false, carrying: false, face: 0, phase: 0, free: 0, sp: null, faceTo: 0 });
    }

    // Rauch-Quads (ein Draw-Call)
    var NP = 70, bg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
    bg.index = pl.index; bg.setAttribute('position', pl.attributes.position); bg.setAttribute('uv', pl.attributes.uv);
    R.pf = { n: NP, off: new Float32Array(NP * 3), size: new Float32Array(NP), alpha: new Float32Array(NP), col: new Float32Array(NP * 3), vel: [], age: [], life: [], s0: [], s1: [], a0: [], head: 0 };
    for (i = 0; i < NP; i++) { R.pf.vel.push(new V3()); R.pf.age.push(99); R.pf.life.push(1); R.pf.s0.push(1); R.pf.s1.push(2); R.pf.a0.push(0.5); }
    R.pf.aOff = new THREE.InstancedBufferAttribute(R.pf.off, 3); R.pf.aSize = new THREE.InstancedBufferAttribute(R.pf.size, 1);
    R.pf.aAlpha = new THREE.InstancedBufferAttribute(R.pf.alpha, 1); R.pf.aCol = new THREE.InstancedBufferAttribute(R.pf.col, 3);
    [R.pf.aOff, R.pf.aSize, R.pf.aAlpha, R.pf.aCol].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); });
    bg.setAttribute('offset', R.pf.aOff); bg.setAttribute('psize', R.pf.aSize); bg.setAttribute('palpha', R.pf.aAlpha); bg.setAttribute('pcol', R.pf.aCol);
    bg.instanceCount = NP;
    var smokeTex = tex(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    R.puffMesh = new THREE.Mesh(bg, new THREE.ShaderMaterial({
      uniforms: { map: { value: smokeTex } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 offset; attribute float psize; attribute float palpha; attribute vec3 pcol; varying vec2 vUv; varying float vA; varying vec3 vC; void main(){ vUv=uv; vA=palpha; vC=pcol; vec4 mv = modelViewMatrix*vec4(offset,1.0); mv.xy += position.xy*psize; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float vA; varying vec3 vC; void main(){ float a = texture2D(map,vUv).a*vA; gl_FragColor = vec4(vC,a); }'
    }));
    R.puffMesh.frustumCulled = false; R.puffMesh.renderOrder = 4; scene.add(R.puffMesh);

    // Ausrufezeichen
    R.alert = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex(128, 128, function (x) {
        x.fillStyle = '#0e1730'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#e5484d'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill();
        x.fillStyle = '#fff7e6'; rr(x, 55, 22, 18, 52, 9); x.fill(); x.beginPath(); x.arc(64, 94, 10, 0, 7); x.fill();
      }), transparent: true, depthTest: false, fog: false
    }));
    R.alert.scale.set(4, 4, 1); R.alert.renderOrder = 6; R.alert.visible = false; scene.add(R.alert);
    // Schiene-Signal (rote Lampe am Zug bei Fehler)
    R.beltTex = tex(64, 64, function (x, w, h) { x.fillStyle = '#2a2d33'; x.fillRect(0, 0, w, h); x.fillStyle = '#5a5f68'; for (var i = 0; i < 4; i++) x.fillRect(0, i * 16, w, 6); }, 1, 4);
  }

  /* ---------- Rauch ---------- */
  function puff(pos, vel, life, s0, s1, a0, col) {
    var P = R.pf, i = P.head++ % P.n;
    P.off[i * 3] = pos.x; P.off[i * 3 + 1] = pos.y; P.off[i * 3 + 2] = pos.z;
    P.vel[i].copy(vel); P.age[i] = 0; P.life[i] = life; P.s0[i] = s0; P.s1[i] = s1; P.a0[i] = a0;
    var c = col || 0xe9e6e1; P.col[i * 3] = ((c >> 16) & 255) / 255; P.col[i * 3 + 1] = ((c >> 8) & 255) / 255; P.col[i * 3 + 2] = (c & 255) / 255;
  }
  function updatePuffs(dt) {
    var P = R.pf, i, a, t;
    for (i = 0; i < P.n; i++) {
      a = (P.age[i] += dt);
      if (a > P.life[i]) { P.alpha[i] = 0; P.size[i] = 0; continue; }
      t = a / P.life[i];
      P.off[i * 3] += P.vel[i].x * dt; P.off[i * 3 + 1] += P.vel[i].y * dt; P.off[i * 3 + 2] += P.vel[i].z * dt;
      P.vel[i].y *= (1 - dt * 0.4);
      P.size[i] = lerp(P.s0[i], P.s1[i], t); P.alpha[i] = P.a0[i] * (1 - t) * Math.min(1, a * 5);
    }
    P.aOff.needsUpdate = P.aSize.needsUpdate = P.aAlpha.needsUpdate = P.aCol.needsUpdate = true;
  }

  /* ---------- Fahrzeuge ---------- */
  /* Zylinder zwischen zwei Punkten (r0 bei p0, r1 bei p1) */
  var _y = new V3(0, 1, 0);
  function segGeo(p0, p1, r0, r1, seg) {
    var d = p1.clone().sub(p0), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg || 6, 1, false);
    var m = new M4().compose(p0.clone().add(p1).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_y, d.normalize()), new V3(1, 1, 1));
    g.applyMatrix4(m); return g;
  }
  function wheelSpec(list, x, r, z, col) { list.push({ x: x, r: r, z: z, col: col }); }
  function buildSteam() {
    var b = new MB(), gl = new MB(), wl = [], k = 0xb3261e, bl = 0x16181b, dk = 0x24272b, st = 0xc7ccd3;
    b.box(13, 0.45, 2.0, 0.2, 1.55, 0, bl);
    b.cyl(1.25, 8.2, 2.1, 3.05, 0, bl, 'x', 24); b.cyl(1.32, 0.7, 6.2, 3.05, 0, dk, 'x', 24); b.cyl(1.0, 0.12, 6.6, 3.05, 0, 0x30343a, 'x', 20);
    b.cyl(0.42, 1.1, 5.5, 4.7, 0, bl, 'y', 14, 0.34); b.cyl(0.62, 0.3, 5.5, 5.35, 0, dk, 'y', 14);
    b.sph(0.62, 3.4, 4.15, 0, bl, 1, 1, 1, 14); b.sph(0.58, 1.4, 4.15, 0, 0x9a7b2e, 1, 1, 1, 14); b.cyl(0.1, 0.5, 0.2, 4.45, 0, st, 'y', 8);
    b.box(3.2, 1.5, 2.3, -1.9, 2.4, 0, bl); b.box(2.7, 3.0, 3.0, -4.1, 3.1, 0, bl); b.box(3.2, 0.16, 3.2, -4.1, 4.68, 0, dk);
    b.cyl(1.6, 3.2, -4.1, 4.3, 0, dk, 'x', 16);
    [-1, 1].forEach(function (s) {
      gl.box(1.0, 0.8, 0.06, -3.6, 3.85, s * 1.52, 0xffcf86); gl.box(0.7, 0.8, 0.06, -4.8, 3.85, s * 1.52, 0xffcf86);
      b.box(11.4, 0.1, 0.5, 1.2, 1.92, s * 1.3, dk); b.box(11.4, 0.16, 0.05, 1.2, 1.84, s * 1.56, k); b.box(1.9, 1.75, 0.07, 5.6, 3.0, s * 1.5, bl);
      b.cyl(0.5, 1.7, 4.9, 1.15, s * 1.28, bl, 'x', 14); b.cyl(0.1, 7, 2, 3.9, s * 1.05, st, 'x', 6);
      [-1.5, 0.7, 2.9].forEach(function (x) { wheelSpec(wl, x, 1.0, s * 0.78, 0xc83a2e); });
      wheelSpec(wl, 4.6, 0.5, s * 0.78, 0xc83a2e); wheelSpec(wl, 5.7, 0.5, s * 0.78, 0xc83a2e); wheelSpec(wl, -4.1, 0.6, s * 0.78, 0xc83a2e);
      gl.sph(0.2, 6.75, 1.95, s * 0.9, 0xfff2c8, 1, 1, 1, 8);
    });
    gl.sph(0.24, 6.5, 4.45, 0, 0xfff2c8, 1, 1, 1, 8);
    b.box(0.25, 0.55, 2.7, 6.45, 1.25, 0, k); [-0.88, 0.88].forEach(function (z) { b.cyl(0.11, 0.5, 6.8, 1.25, z, dk, 'x', 8); b.cyl(0.24, 0.08, 7.07, 1.25, z, st, 'x', 12); });
    return { body: b.geo(), glow: gl.geo(), wheels: wl, rods: true };
  }
  function buildTender() {
    var b = new MB(), wl = [], k = 0xb3261e, bl = 0x16181b, dk = 0x24272b, st = 0xc7ccd3;
    b.box(7.2, 0.4, 2.0, 0, 1.4, 0, bl); b.box(7, 2.3, 2.9, 0, 2.75, 0, bl); b.box(5.4, 0.5, 2.3, 0.2, 3.95, 0, 0x0c0c0d);
    [-1, 1].forEach(function (s) { b.box(7, 0.14, 0.05, 0, 1.75, s * 1.47, k); [-2.6, -0.9, 0.9, 2.6].forEach(function (x) { wheelSpec(wl, x, 0.55, s * 0.78, 0xc83a2e); }); });
    b.box(0.25, 0.55, 2.7, -3.65, 1.25, 0, k); [-0.88, 0.88].forEach(function (z) { b.cyl(0.11, 0.5, -3.95, 1.25, z, dk, 'x', 8); b.cyl(0.24, 0.08, -4.27, 1.25, z, st, 'x', 12); });
    b.box(0.25, 0.55, 2.7, 3.65, 1.25, 0, k);
    return { body: b.geo(), glow: new MB().geo(), wheels: wl };
  }
  function buildDiesel() {
    var b = new MB(), gl = new MB(), wl = [], blue = 0x1f5fa6, wh = 0xdfe6ee, dk = 0x24272b, glass = 0x25323f;
    b.box(21.6, 0.55, 2.5, -3.6, 1.4, 0, dk);
    b.box(4.4, 0.55, 2.3, 4.4, 1.0, 0, 0x30343a); b.box(4.4, 0.55, 2.3, -10.4, 1.0, 0, 0x30343a);
    b.box(21.2, 2.3, 2.9, -3.5, 2.95, 0, blue);                       // Unterkörper
    b.box(21.2, 0.35, 2.94, -3.5, 3.55, 0, wh);                       // weißer Streifen
    b.box(13.6, 1.25, 2.7, -7.7, 4.75, 0, wh);                        // Maschinenhaube
    b.box(5.2, 3.5, 2.9, 4.3, 3.75, 0, wh); b.box(5.5, 0.28, 3.1, 4.3, 5.6, 0, 0x9aa3ad);  // Führerhaus
    b.box(5.25, 1.5, 2.94, 4.3, 2.55, 0, blue);
    b.box(0.5, 1.5, 2.9, 7.05, 2.35, 0, 0xffc94a);                    // gelbe Front
    b.box(0.12, 1.5, 2.5, 6.92, 4.75, 0, glass);                      // Frontscheibe
    [-1, 1].forEach(function (s) {
      b.box(2.5, 1.3, 0.08, 4.3, 4.75, s * 1.46, glass); b.box(0.9, 0.3, 0.06, -3, 3.2, s * 1.48, 0xffc94a);
      for (var i = 0; i < 5; i++) b.box(0.18, 0.9, 0.05, -12 + i * 2.2, 4.8, s * 1.37, 0xbac4cf);
      wheelSpec(wl, 5.6, 0.62, s * 0.8, 0x333840); wheelSpec(wl, 3.2, 0.62, s * 0.8, 0x333840);
      wheelSpec(wl, -9.2, 0.62, s * 0.8, 0x333840); wheelSpec(wl, -11.6, 0.62, s * 0.8, 0x333840);
      gl.sph(0.25, 7.1, 2.9, s * 1.0, 0xfffbe0, 1, 1, 1, 8);
    });
    gl.sph(0.25, 7.0, 5.0, 0, 0xfffbe0, 1, 1, 1, 8);
    [-5.2, -8.4, -11.6].forEach(function (x) { b.cyl(0.95, 0.25, x, 5.5, 0, 0x4a5058, 'y', 16); b.cyl(0.35, 0.06, x, 5.65, 0, 0x2a2d33, 'y', 10); });
    b.box(2.2, 0.5, 1.8, -1.2, 5.55, 0, 0xbac4cf);
    b.cyl(0.2, 0.25, 4.3, 5.85, 0, 0x555a60, 'y', 8); gl.cyl(0.3, 0.45, 4.3, 6.2, 0, 0xff8a1d, 'y', 12);  // Rundumlicht
    b.box(0.25, 0.55, 2.7, 7.3, 1.25, 0, 0xb3261e); b.box(0.25, 0.55, 2.7, -14.2, 1.25, 0, 0xb3261e);
    [-0.88, 0.88].forEach(function (z) { b.cyl(0.24, 0.08, 7.55, 1.25, z, 0xc7ccd3, 'x', 12); b.cyl(0.24, 0.08, -14.5, 1.25, z, 0xc7ccd3, 'x', 12); b.cyl(0.11, 0.5, 7.4, 1.25, z, dk, 'x', 8); b.cyl(0.11, 0.5, -14.3, 1.25, z, dk, 'x', 8); });
    return { body: b.geo(), glow: gl.geo(), wheels: wl };
  }
  function buildWagon() {
    var b = new MB(), wl = [], body = 0x7c3b2c, rib = 0x68301f, dk = 0x24272b;
    b.box(10.4, 0.35, 2.3, 0, 1.15, 0, dk); b.box(10, 0.2, 2.8, 0, 1.4, 0, body);
    [-1, 1].forEach(function (s) {
      b.box(10, 1.7, 0.14, 0, 2.3, s * 1.4, body); b.box(0.14, 1.7, 2.9, s * 5, 2.3, 0, body);
      for (var i = 0; i < 9; i++) b.box(0.14, 1.8, 0.08, -4.6 + i * 1.15, 2.3, s * 1.5, rib);
      [-3.7, -2.3, 2.3, 3.7].forEach(function (x) { wheelSpec(wl, x, 0.46, s * 0.78, 0x2e3238); });
      b.box(2.6, 0.5, 0.12, -3, 0.6, s * 1.0, dk); b.box(2.6, 0.5, 0.12, 3, 0.6, s * 1.0, dk);
    });
    [[5.1, 1], [-5.1, -1]].forEach(function (q) {
      b.box(0.25, 0.55, 2.7, q[0], 1.25, 0, 0xb3261e);
      [-0.88, 0.88].forEach(function (z) { b.cyl(0.11, 0.5, q[0] + q[1] * 0.35, 1.25, z, dk, 'x', 8); b.cyl(0.24, 0.08, q[0] + q[1] * 0.62, 1.25, z, 0xc7ccd3, 'x', 12); });
      b.box(0.85, 0.16, 0.22, q[0] + q[1] * 0.5, 1.2, 0, 0x2a2d33); b.cyl(0.2, 0.12, q[0] + q[1] * 0.9, 1.2, 0, 0x8d949c, 'y', 10);   // Kupplung
    });
    return { body: b.geo(), glow: new MB().geo(), wheels: wl };
  }
  function makeVehicle(kind) {
    if (!GEO[kind]) GEO[kind] = kind === 'steam' ? buildSteam() : kind === 'tender' ? buildTender() : kind === 'diesel' ? buildDiesel() : buildWagon();
    var G = GEO[kind], g = new THREE.Group();
    var m = new THREE.Mesh(G.body, R.mat.metal); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (G.glow.attributes.position.count) { var gm = new THREE.Mesh(G.glow, R.mat.glow); g.add(gm); }
    var v = { kind: kind, g: g, wheels: G.wheels, d: 0, off: 0, lat: 0, yaw: 0, attached: true, crates: [], rods: null, id: 0, cargo: null };
    if (G.rods) {
      v.rods = []; var steel = new THREE.MeshStandardMaterial({ color: 0xc7ccd3, roughness: 0.25, metalness: 0.9 });
      [-1, 1].forEach(function (s) {
        var rod = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.16, 0.1), steel), main = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.13, 0.1), steel);
        rod.position.z = s * 1.02; main.position.z = s * 1.12; rod.userData.own = main.userData.own = true; g.add(rod, main); v.rods.push([rod, main, s]);
      });
    }
    return v;
  }

  /* ---------- Strecke ---------- */
  function wrapPi(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  /* ---------- Welt: Karte -> 3D. Städte an ihren Kartenorten, Gleisnetz, Fahrwege ---------- */
  var K = 3.0, ST_STOP = 40, ST_E = 150;   // Kartenmaßstab; Halteplatz, Gleisenden des Bahnhofs (x-Achse = Fahrtrichtung bei der Einfahrt)
  function Path(pts) {   // pts: [[x,z],...]; Parameter d = Bogenlänge
    var i, P = [], cum = [0];
    for (i = 0; i < pts.length; i++) {
      if (i && Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]) < 1e-6) continue;
      if (P.length) cum.push(cum[cum.length - 1] + Math.sqrt(Math.pow(pts[i][0] - P[P.length - 1].x, 2) + Math.pow(pts[i][1] - P[P.length - 1].z, 2)));
      P.push(new V3(pts[i][0], 0, pts[i][1]));
    }
    this.P = P; this.cum = cum; this.n = P.length; this.total = cum[cum.length - 1];
  }
  Path.prototype.at = function (d) {
    var P = this.P, c = this.cum, n = this.n, lo = 0, hi = n - 1, m, f;
    if (d <= 0) { return P[0].clone().addScaledVector(P[1].clone().sub(P[0]).normalize(), d); }
    if (d >= this.total) { return P[n - 1].clone().addScaledVector(P[n - 1].clone().sub(P[n - 2]).normalize(), d - this.total); }
    while (hi - lo > 1) { m = (lo + hi) >> 1; if (c[m] <= d) lo = m; else hi = m; }
    f = (d - c[lo]) / ((c[hi] - c[lo]) || 1);
    return P[lo].clone().lerp(P[hi], f);
  };
  function PB() { this.p = []; }
  PB.prototype.line = function (a, b) {
    var L = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), n = Math.max(1, Math.ceil(L / 2)), i;
    for (i = this.p.length ? 1 : 0; i <= n; i++) this.p.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    return this;
  };
  PB.prototype.pts = function (arr) { for (var i = this.p.length ? 1 : 0; i < arr.length; i++) this.p.push(arr[i]); return this; };
  function cubicPts(p0, c1, c2, p1) {   // Kurve, alle 2 Einheiten ein Punkt
    var raw = [], i, N = 240;
    for (i = 0; i <= N; i++) { var u = i / N, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; raw.push([a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]]); }
    var cum = [0]; for (i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.sqrt(Math.pow(raw[i][0] - raw[i - 1][0], 2) + Math.pow(raw[i][1] - raw[i - 1][1], 2)));
    var tot = cum[N], n = Math.max(2, Math.round(tot / 2)), out = [], j = 0;
    for (i = 0; i <= n; i++) { var s = tot * i / n; while (j < N - 1 && cum[j + 1] < s) j++; var f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1); out.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f]); }
    return out;
  }
  function bezPts(p0, t0, p1, t1) {   // Kurve von p0 (Richtung t0) nach p1 (Richtung t1)
    var dist = Math.sqrt(Math.pow(p1[0] - p0[0], 2) + Math.pow(p1[1] - p0[1], 2)), h = Math.max(70, 0.42 * dist);
    return cubicPts(p0, [p0[0] + t0[0] * h, p0[1] + t0[1] * h], [p1[0] - t1[0] * h, p1[1] - t1[1] * h], p1);
  }
  /* Bahnhofs-Rahmen je Besuch: Der Zug fährt immer mit der Lok voran und hält mit der Lok bei x=0, Blick nach +x (Besuchs-Richtung s=+1 oder -1 zur Achse der Stadt).
     Wer umkehren muss, fährt am Bahnhof eine Wendeschleife (Gleisbogen um den Bahnhof) und kommt auf demselben Gleis zurück. */
  function worldLayout(level, cities) {
    var Pf = root.Plan && root.Plan.cityPos, keys = Object.keys(level.cities || {}), Wp = {}, alpha = {}, Fr = {}, curves = {}, loops = {}, W = { F: Fr, curves: curves, loops: loops };
    cities.forEach(function (c) { if (keys.indexOf(c) < 0) keys.push(c); });
    keys.forEach(function (c, ix) { var p = Pf ? Pf(c) : null; Wp[c] = p ? { x: p[0] * K, z: p[1] * K } : { x: 500 + ix * 900, z: 0 }; });
    function chord(a, b) { return Math.atan2(Wp[b].z - Wp[a].z, Wp[b].x - Wp[a].x); }
    cities.forEach(function (c, i) { if (alpha[c] !== undefined) return; if (i > 0) alpha[c] = chord(cities[i - 1], c); else if (cities.length > 1) alpha[c] = chord(c, cities[1]); });
    keys.forEach(function (c) {
      if (alpha[c] !== undefined) return;
      var nb = null; (level.edges || []).forEach(function (e) { if (!nb && e[0] === c) nb = e[1]; else if (!nb && e[1] === c) nb = e[0]; });
      alpha[c] = nb && Wp[nb] ? chord(nb, c) : 0;
    });
    keys.forEach(function (c) {
      var a = alpha[c], ux = Math.cos(a), uz = Math.sin(a), sx = Wp[c].x + ux * ST_STOP, sz = Wp[c].z + uz * ST_STOP;
      Fr[c] = { c: c, a: a, ux: ux, uz: uz, sx: sx, sz: sz, E: { '+': [sx + ux * ST_E, sz + uz * ST_E], '-': [sx - ux * ST_E, sz - uz * ST_E] } };
    });
    W.vis = [1];   // Besuchs-Richtung je Halt (Halt 0 schaut in +x)
    function loopOf(c) {   // Wendeschleife: von Ende '+' um den Bahnhof (Seite ohne Bahnsteig) zu Ende '-'
      if (!loops[c]) { var f = Fr[c], nx = -f.uz, nz = f.ux, p0 = f.E['+'], p1 = f.E['-'];
        loops[c] = cubicPts(p0, [p0[0] + f.ux * 120 + nx * 130, p0[1] + f.uz * 120 + nz * 130], [p1[0] + f.ux * 120 + nx * 130, p1[1] + f.uz * 120 + nz * 130], p1); }
      return loops[c];
    }
    function opts(a, b, sa) {
      var fa = Fr[a], fb = Fr[b], out = [];
      ['+', '-'].forEach(function (e0) { ['+', '-'].forEach(function (e1) {
        var s0 = e0 === '+' ? 1 : -1, s1 = e1 === '-' ? 1 : -1, p0 = fa.E[e0], p1 = fb.E[e1];
        var t0 = [s0 * fa.ux, s0 * fa.uz], t1 = [s1 * fb.ux, s1 * fb.uz], ch = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        var loop = sa !== null && (s0 > 0) !== (sa > 0);
        var cost = Math.abs(wrapPi(Math.atan2(t0[1], t0[0]) - ch)) + Math.abs(wrapPi(ch - Math.atan2(t1[1], t1[0]))) + (loop ? 2.2 : 0);
        var n0 = a + e0, n1 = b + e1;
        out.push({ e0: e0, e1: e1, p0: p0, p1: p1, t0: t0, t1: t1, cost: cost, loop: loop, n0: n0, n1: n1, key: [n0, n1].sort().join('|'), s1: s1 });
      }); });
      return out;
    }
    function getCurve(a, b, sa) {   // vorhandenes Gleis wiederverwenden, sonst das mit der sanftesten Kurve bauen
      var o = opts(a, b, sa), ex = o.filter(function (x) { return curves[x.key]; }), pool = ex.length ? ex : o;
      pool.sort(function (x, y) { return x.cost - y.cost; });
      var ch = pool[0];
      if (!curves[ch.key]) curves[ch.key] = { from: ch.n0, pts: bezPts(ch.p0, ch.t0, ch.p1, ch.t1) };
      var cv = curves[ch.key]; ch.pts = cv.from === ch.n0 ? cv.pts : cv.pts.slice().reverse();
      return ch;
    }
    function at(f, s, x) { return [f.sx + f.ux * s * x, f.sz + f.uz * s * x]; }
    function done(pb, iA, iB) { var p = new Path(pb.p); return { path: p, dA: p.cum[iA], dB: p.cum[iB] }; }
    W.leg = function (i, a, b) {
      var sa = W.vis[i], g = getCurve(a, b, sa), fa = Fr[a], fb = Fr[b], pb = new PB(), Sa = [fa.sx, fa.sz], Sb = [fb.sx, fb.sz], iA, iB, sb = g.s1;
      pb.line(at(fa, sa, -250), Sa); iA = pb.p.length - 1;
      pb.line(Sa, at(fa, sa, ST_E));
      if (g.loop) { var lp = loopOf(a); pb.pts(sa > 0 ? lp : lp.slice().reverse()); }
      pb.pts(g.pts);
      pb.line(g.p1, Sb); iB = pb.p.length - 1; pb.line(Sb, at(fb, sb, 100));
      W.vis[i + 1] = sb;
      var r = done(pb, iA, iB); r.loop = g.loop; r.sb = sb; return r;
    };
    W.stub = function (c) { var f = Fr[c], pb = new PB(); pb.line(at(f, 1, -250), [f.sx, f.sz]); var iA = pb.p.length - 1; pb.line([f.sx, f.sz], at(f, 1, 100)); var r = done(pb, iA, iA); r.loop = false; return r; };
    W.edges = function (edges) { (edges || []).forEach(function (e) { if (Fr[e[0]] && Fr[e[1]]) getCurve(e[0], e[1], null); }); };
    W.lines = function () {   // alle Gleisstücke zum Zeichnen
      var out = [];
      Object.keys(Fr).forEach(function (c) { var f = Fr[c]; out.push({ pts: new PB().line(f.E['-'], f.E['+']).p, curve: false }); });
      Object.keys(curves).forEach(function (k) { out.push({ pts: curves[k].pts, curve: true }); });
      Object.keys(loops).forEach(function (k) { out.push({ pts: loops[k], curve: true }); });
      return out;
    };
    W.cityXZ = Wp;
    return W;
  }
  function placeOnP(path, o, d, y, chord, lat, yaw) {
    var p = path.at(d), a = path.at(d - chord), b = path.at(d + chord), th = Math.atan2(-(b.z - a.z), b.x - a.x);
    o.position.set(p.x + (lat || 0) * Math.sin(th), y, p.z + (lat || 0) * Math.cos(th)); o.rotation.y = th + (yaw || 0);
  }
  function placeOn(o, d, y, chord, lat, yaw) { placeOnP(S.path, o, d, y, chord, lat, yaw); }
  function disposeTree(o) {
    o.traverse(function (c) { if (c.geometry && c.userData.own) c.geometry.dispose(); if (c.userData.ownTex && c.material && c.material.map) { c.material.map.dispose(); c.material.dispose(); } });
  }
  function buildTrack() {
    var g = new THREE.Group(), world = S.world;
    S.track = g; R.scene.add(g);
    world.lines().forEach(function (ln) { addTrack(g, ln.pts, ln.curve); });
    buildScenery(g, world);
  }
  function addTrack(g, pts, isCurve) {
    var path = new Path(pts), len = path.total, N = Math.floor(len / 2) + 1, i, pos = [], uv = [], idx = [], o = new THREE.Object3D();
    for (i = 0; i < N; i++) {
      var d = Math.min(len, i * 2), a = path.at(d - 1), b = path.at(d + 1), tx = b.x - a.x, tz = b.z - a.z, l = Math.sqrt(tx * tx + tz * tz) || 1; tx /= l; tz /= l;
      var p = path.at(d);
      [[-2.9, 0.06], [-1.7, 0.24], [1.7, 0.24], [2.9, 0.06]].forEach(function (of, k) { pos.push(p.x - tz * of[0], of[1], p.z + tx * of[0]); uv.push(k / 3 * 1.5, d / 4); });
      if (i < N - 1) { var q = i * 4; for (var k = 0; k < 3; k++) idx.push(q + k, q + k + 4, q + k + 1, q + k + 1, q + k + 4, q + k + 5); }
    }
    var bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bgeo.setIndex(idx); bgeo.computeVertexNormals();
    var bm = new THREE.Mesh(bgeo, R.mat.ballast); bm.receiveShadow = true; bm.userData.own = true; bm.frustumCulled = false; g.add(bm);
    var n = Math.floor(len / 0.68), im = new THREE.InstancedMesh(R.geoSleeper, R.mat.sleeper, n);
    for (i = 0; i < n; i++) { placeOnP(path, o, 0.3 + i * 0.68, 0.27, 0.6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.frustumCulled = false; im.receiveShadow = true; g.add(im);
    [-1, 1].forEach(function (sd) {
      var rp = [];
      for (var i = 0; i < N; i += 2) {
        var d = Math.min(len, i * 2), a = path.at(d - 1), b = path.at(d + 1), tx = b.x - a.x, tz = b.z - a.z, l = Math.sqrt(tx * tx + tz * tz), p = path.at(d);
        rp.push(new V3(p.x - tz / l * sd * 0.7175, 0.4, p.z + tx / l * sd * 0.7175));
      }
      var r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), rp.length * 2, 0.065, 5, false), R.mat.rail); r.userData.own = true; r.frustumCulled = false; g.add(r);
    });
    if (isCurve) {
      var np = Math.floor((len - 40) / 58), pm = new THREE.InstancedMesh(R.geoPole, R.mat.pole, Math.max(1, np)), am = new THREE.InstancedMesh(R.geoArm, R.mat.pole, Math.max(1, np)), oo = new THREE.Object3D(), oa = new THREE.Object3D();
      for (i = 0; i < np; i++) {
        placeOnP(path, oo, 30 + i * 58, 0, 1); oo.updateMatrix();
        var loc = new V3(0, 3.75, 5.2).applyMatrix4(oo.matrix); oa.position.copy(loc); oa.rotation.copy(oo.rotation); oa.updateMatrix(); pm.setMatrixAt(i, oa.matrix);
        loc = new V3(0, 6.8, 5.2).applyMatrix4(oo.matrix); oa.position.copy(loc); oa.updateMatrix(); am.setMatrixAt(i, oa.matrix);
      }
      pm.count = am.count = np; pm.frustumCulled = am.frustumCulled = false; pm.castShadow = true; g.add(pm, am);
    }
  }

  /* ---------- Landschaft: Wälder, Wiesen, Obstgärten, Seen, Höfe, Berge – über die ganze Karte ---------- */
  function buildScenery(g, world) {
    var rn = rng(11), i, k, j, q;
    var tp = [], mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    world.lines().forEach(function (ln) { for (var t = 0; t < ln.pts.length; t += 3) { var p = ln.pts[t]; tp.push(p[0], p[1]); mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mnz = Math.min(mnz, p[1]); mxz = Math.max(mxz, p[1]); } });
    function trackDist(x, z) { var m = 1e12; for (var q2 = 0; q2 < tp.length; q2 += 2) { var dx = tp[q2] - x, dz = tp[q2 + 1] - z, dd = dx * dx + dz * dz; if (dd < m) m = dd; } return Math.sqrt(m); }
    function trackNear(x, z) { var m = 1e12, bx = 0, bz = 0; for (var q2 = 0; q2 < tp.length; q2 += 2) { var dx = tp[q2] - x, dz = tp[q2 + 1] - z, dd = dx * dx + dz * dz; if (dd < m) { m = dd; bx = tp[q2]; bz = tp[q2 + 1]; } } return [bx, bz]; }
    var fr = Object.keys(world.F).map(function (c) { return world.F[c]; });
    function stationBlock(x, z, wide) {
      for (var q2 = 0; q2 < fr.length; q2++) {
        var f = fr[q2], lx = (x - f.sx) * f.ux + (z - f.sz) * f.uz, lz = -(x - f.sx) * f.uz + (z - f.sz) * f.ux;
        if (lx > -210 - (wide ? 40 : 0) && lx < 210 + (wide ? 40 : 0) && lz > -90 - (wide ? 40 : 0) && lz < 90 + (wide ? 40 : 0)) return true;
      }
      return false;
    }
    var lakes = [];
    function inLake(x, z, pad) { for (var q2 = 0; q2 < lakes.length; q2++) { var l = lakes[q2], dx = x - l.x, dz = z - l.z, dd = Math.sqrt(dx * dx + dz * dz); if (dd < Math.max(l.rx, l.rz) + pad) { var c = Math.cos(l.ry), s2 = Math.sin(l.ry), u = (dx * c + dz * s2) / (l.rx + pad), v = (-dx * s2 + dz * c) / (l.rz + pad); if (u * u + v * v < 1) return true; } } return false; }
    function ok(x, z, r) { return !stationBlock(x, z) && !inLake(x, z, 3) && trackDist(x, z) >= r; }
    var C = {};
    function part(name, x, y, z, sx, sy, sz, ry, col) { (C[name] = C[name] || []).push([x, y, z, sx, sy, sz, ry, col]); }
    var tc = new THREE.Color();
    function hsl(h, s, l) { return tc.setHSL(h, s, l).getHex(); }
    function decid(x, z, s) {
      var v = rn(), col;
      if (v < 0.12) col = hsl(0.07 + rn() * 0.06, 0.62, 0.36 + rn() * 0.1);          // Herbstbaum: orange/gelb
      else if (v < 0.34) col = hsl(0.22 + rn() * 0.05, 0.5, 0.3 + rn() * 0.08);      // frisches Grün
      else col = hsl(0.25 + rn() * 0.09, 0.34 + rn() * 0.14, 0.15 + rn() * 0.1);
      var ry = rn() * 6;
      part('trunk', x, 1.5 * s, z, s, s, s, ry);
      part('crown', x, 4.4 * s, z, 2.4 * s, 2.9 * s, 2.4 * s, ry, col);
      part('crown', x + 0.7 * s, 6.2 * s, z + 0.3 * s, 1.7 * s, 2 * s, 1.7 * s, ry, col);
      return col;
    }
    function pine(x, z, s) {
      var col = hsl(0.38 + rn() * 0.05, 0.42 + rn() * 0.12, 0.11 + rn() * 0.08);
      part('trunk', x, 1.5 * s, z, 0.9 * s, 1.1 * s, 0.9 * s, 0);
      part('cone', x, (2.4 + 2.1) * s, z, 2.9 * s, 4.2 * s, 2.9 * s, 0, col);
      part('cone', x, (4.6 + 1.9) * s, z, 2.2 * s, 3.8 * s, 2.2 * s, 0, col);
      part('cone', x, (6.8 + 1.7) * s, z, 1.5 * s, 3.4 * s, 1.5 * s, 0, col);
    }
    function birch(x, z, s) {
      var col = hsl(0.16 + rn() * 0.06, 0.5, 0.42 + rn() * 0.12);
      part('btrunk', x, 2.5 * s, z, 0.62 * s, 1.67 * s, 0.62 * s, 0);
      part('crown', x, 5.3 * s, z, 1.9 * s, 2.5 * s, 1.9 * s, rn() * 6, col);
      part('crown', x + 0.5 * s, 7 * s, z - 0.3 * s, 1.3 * s, 1.7 * s, 1.3 * s, 0, col);
    }
    function bush(x, z, s) {
      var col = rn() < 0.16 ? hsl(0.93 + rn() * 0.05, 0.5, 0.58) : hsl(0.22 + rn() * 0.12, 0.4 + rn() * 0.2, 0.2 + rn() * 0.12);
      part('crown', x, 0.8 * s, z, 1.5 * s, 1.0 * s, 1.5 * s, rn() * 6, col);
    }
    function fruitTree(x, z, s, fcol) {
      decid(x, z, s * 0.8);
      for (var q = 0; q < 6; q++) { var a = rn() * 6.283, r = 2.0 * s * (0.5 + rn() * 0.5), y = (3.0 + rn() * 2.6) * s * 0.8 + 0.6; part('fruit', x + Math.cos(a) * r * 1.0, y, z + Math.sin(a) * r * 1.0, 0.36 * s, 0.36 * s, 0.36 * s, 0, fcol); }
    }
    function anyTree(x, z, s, w) {   // w = Gewichte [laub, kiefer, birke, busch]
      var v = rn() * (w[0] + w[1] + w[2] + w[3]);
      if (v < w[0]) decid(x, z, s); else if ((v -= w[0]) < w[1]) pine(x, z, s * 1.05); else if ((v - w[1]) < w[2]) birch(x, z, s); else bush(x, z, s * 0.9);
    }
    var FL = [0xffd93b, 0xffffff, 0xe5484d, 0xb36bd6, 0xff8fb1, 0xff8a1d];
    function flowers(fx, fz, n, rad) {
      var c1 = FL[(rn() * FL.length) | 0], mix = rn() < 0.4;
      for (var q3 = 0; q3 < n; q3++) {
        var a = rn() * 6.283, r = rad * Math.sqrt(rn()), x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r;
        if (ok(x, z, 11)) part('flower', x, 0.28, z, 0.5, 0.35, 0.5, 0, mix ? FL[(rn() * FL.length) | 0] : c1);
      }
    }
    var sheepMB = new MB();
    function sheep(x, z) {
      var ry = rn() * 6.283, c = Math.cos(ry), sn = Math.sin(ry);
      sheepMB.put(new THREE.SphereGeometry(0.9, 8, 6), x, 1.15, z, 0xf2efe6, 0, ry, 0, 1.35, 1, 1);
      sheepMB.sph(0.45, x + c * 1.35, 1.45, z - sn * 1.35, 0x2f2b2b, 1, 1.05, 0.9, 8);
      [[-0.6, -0.4], [-0.6, 0.4], [0.6, -0.4], [0.6, 0.4]].forEach(function (o) { sheepMB.cyl(0.1, 0.8, x + c * o[0] + sn * o[1], 0.4, z - sn * o[0] + c * o[1], 0x2f2b2b, 'y', 5); });
    }
    function rock(x, z, s) { part('rock', x, 0.4 * s, z, 1.6 * s, 1.0 * s, 1.3 * s, rn() * 6, hsl(0.08, 0.06, 0.38 + rn() * 0.18)); }
    var farmMeshes = [];
    function farm(fx, fz, fth) {
      var mb = new MB(), roofC = 0xb5483a;
      mb.box(9, 6, 7, 0, 3, 0, 0xf1e2c3); mb.prism(9.6, 8.6, 3.8, 0, 0, 6, 0, roofC, 0); mb.box(1.6, 3.2, 0.2, 0, 1.6, 3.55, 0x6b4a2e);
      mb.box(1.8, 1.8, 0.2, -2.8, 3.6, 3.55, 0xffe2a0); mb.box(1.8, 1.8, 0.2, 2.8, 3.6, 3.55, 0xffe2a0); mb.cyl(0.6, 3, 2.5, 7.8, -1.5, 0x8a3f33, 'y', 6);
      mb.box(12, 8, 9, 15, 4, 1, 0xa63a30); mb.prism(12.6, 10.8, 4.4, 0, 15, 8, 1, 0x5b3a32, 0); mb.box(4.4, 5.4, 0.2, 15, 2.7, 5.55, 0xf1e2c3); mb.box(0.4, 5.6, 0.25, 15, 2.8, 5.58, 0x7a2a22);
      mb.cyl(2.4, 13, -12, 6.5, 2, 0xc9ccd1, 'y', 10); mb.sph(2.4, -12, 13, 2, 0x9aa0a8, 1, 0.7, 1, 10);
      for (var q = 0; q < 9; q++) mb.box(0.25, 1.5, 0.25, -6 + q * 3, 0.75, 14, 0x9b7b55), mb.box(3, 0.2, 0.2, -4.5 + q * 3, 1.1, 14, 0x9b7b55);
      var mesh = new THREE.Mesh(mb.geo(), R.mat.matte); mesh.position.set(fx, 0, fz); mesh.rotation.y = fth; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.own = true; farmMeshes.push(mesh);
    }

    // ---- Zellen (Biome) ----
    var CS = 240, cells = [], types = ['forest', 'forest', 'forest', 'meadow', 'meadow', 'orchard', 'lake', 'mix'];
    for (var cx = Math.floor((mnx - 550) / CS); cx <= Math.floor((mxx + 550) / CS); cx++) for (var cz = Math.floor((mnz - 550) / CS); cz <= Math.floor((mxz + 550) / CS); cz++) {
      var mx = (cx + 0.5) * CS, mz = (cz + 0.5) * CS; if (trackDist(mx, mz) < 520) cells.push([cx * CS, cz * CS, types[(rn() * types.length) | 0], trackDist(mx, mz)]);
    }
    function rx(c) { return c[0] + rn() * CS; } function rz(c) { return c[1] + rn() * CS; }
    cells.forEach(function (c) {
      var t = c[2], m, q2, x, z;
      if (t === 'forest' || t === 'mix') {
        var ng = (t === 'mix' ? 1 : 2) + (rn() < 0.5 ? 1 : 0);
        for (q2 = 0; q2 < ng; q2++) {
          var gx = rx(c), gz = rz(c), kind = rn(), cnt = 12 + ((rn() * 26) | 0), rad = 18 + rn() * 26;
          var w = kind < 0.55 ? [0.08, 0.8, 0.04, 0.08] : (kind < 0.85 ? [0.7, 0.04, 0.12, 0.14] : [0.3, 0.2, 0.4, 0.1]);
          for (m = 0; m < cnt; m++) { var a = rn() * 6.283, r = rad * Math.sqrt(rn()); x = gx + Math.cos(a) * r; z = gz + Math.sin(a) * r; if (ok(x, z, 11)) anyTree(x, z, 0.8 + rn() * 0.8, w); }
        }
      }
      if (t === 'meadow' || t === 'mix') {
        for (q2 = 0; q2 < 5; q2++) flowers(rx(c), rz(c), 14 + ((rn() * 16) | 0), 5 + rn() * 6);
        for (q2 = 0; q2 < 3; q2++) { x = rx(c); z = rz(c); if (ok(x, z, 10)) rock(x, z, 0.7 + rn() * 1.2); }
        if (rn() < 0.8) { var fx = rx(c), fz = rz(c), n = 4 + ((rn() * 4) | 0); for (m = 0; m < n; m++) { x = fx + (rn() - 0.5) * 24; z = fz + (rn() - 0.5) * 24; if (ok(x, z, 10)) sheep(x, z); } }
        if (t === 'meadow' && rn() < 0.3) { x = rx(c); z = rz(c); var tn = trackNear(x, z), dd = Math.sqrt(Math.pow(tn[0] - x, 2) + Math.pow(tn[1] - z, 2)); if (dd > 50 && dd < 160 && ok(x, z, 45) && !inLake(x, z, 30) && !stationBlock(x, z, true)) farm(x, z, Math.atan2(tn[0] - x, tn[1] - z)); }
      }
      if (t === 'orchard') {
        var ox = c[0] + 10 + rn() * 60, oz = c[1] + 10 + rn() * 60, nr = 4 + ((rn() * 3) | 0), nco = 8 + ((rn() * 4) | 0), fc = rn() < 0.5 ? 0xff8a1d : 0xd63a2e;
        for (q2 = 0; q2 < nr; q2++) for (m = 0; m < nco; m++) { x = ox + m * 10.5; z = oz + q2 * 11; if (ok(x, z, 10)) fruitTree(x, z, 0.95 + rn() * 0.2, fc); }
      }
      if (t === 'lake') {
        for (j = 0; j < 6; j++) {
          var lx0 = rx(c), lz0 = rz(c), rx0 = 32 + rn() * 28, rz0 = 22 + rn() * 18;
          if (!ok(lx0, lz0, Math.max(rx0, rz0) + 20) || stationBlock(lx0, lz0, true)) continue;
          var ry = rn() * 3.14; lakes.push({ x: lx0, z: lz0, rx: rx0, rz: rz0, ry: ry });
          for (m = 0; m < 18; m++) {
            var a2 = m / 18 * 6.283 + rn() * 0.3, ex = Math.cos(a2) * (rx0 + 6 + rn() * 8), ez = Math.sin(a2) * (rz0 + 6 + rn() * 8);
            var wx = lx0 + ex * Math.cos(ry) - ez * Math.sin(ry), wz = lz0 + ex * Math.sin(ry) + ez * Math.cos(ry);
            if (!ok(wx, wz, 12)) continue;
            var v2 = rn(); if (v2 < 0.4) birch(wx, wz, 0.9 + rn() * 0.6); else if (v2 < 0.75) decid(wx, wz, 0.9 + rn() * 0.7); else if (v2 < 0.9) bush(wx, wz, 1); else rock(wx, wz, 0.8 + rn());
          }
          break;
        }
      }
      // verstreute Bäume
      var ns = 8 + ((rn() * 8) | 0);
      for (q2 = 0; q2 < ns; q2++) { x = rx(c); z = rz(c); if (ok(x, z, 12)) anyTree(x, z, 0.8 + rn() * 0.9, [0.42, 0.28, 0.12, 0.18]); }
    });
    // ---- Instanzen bauen ----
    var spec = { trunk: [R.geoTrunk, R.mat.trunk, 1], btrunk: [R.geoTrunk, R.mat.birch, 1], crown: [R.geoCrown, R.mat.crown, 1], cone: [R.geoCone, R.mat.crown, 1], fruit: [R.geoSmall, R.mat.crown, 0], flower: [R.geoSmall, R.mat.crown, 0], rock: [R.geoSmall, R.mat.crown, 1] };
    var ot = new THREE.Object3D(), co = new THREE.Color();
    Object.keys(C).forEach(function (nm) {
      var L = C[nm], sp2 = spec[nm], im = new THREE.InstancedMesh(sp2[0], sp2[1], L.length), q2;
      for (q2 = 0; q2 < L.length; q2++) {
        var e = L[q2]; ot.position.set(e[0], e[1], e[2]); ot.scale.set(e[3], e[4], e[5]); ot.rotation.set(0, e[6], 0); ot.updateMatrix(); im.setMatrixAt(q2, ot.matrix);
        if (e[7] !== undefined) im.setColorAt(q2, co.setHex(e[7]));
      }
      im.frustumCulled = false; im.castShadow = !!sp2[2]; g.add(im);
    });
    if (sheepMB.parts.length) { var shm = new THREE.Mesh(sheepMB.geo(), R.mat.matte); shm.castShadow = true; shm.userData.own = true; shm.frustumCulled = false; g.add(shm); }
    farmMeshes.forEach(function (m) { g.add(m); });
    lakes.forEach(function (l) {
      var shore = new THREE.Mesh(new THREE.CircleGeometry(1, 28), R.mat.shore), w = new THREE.Mesh(new THREE.CircleGeometry(1, 28), R.mat.water);
      shore.scale.set(l.rx + 3.5, l.rz + 3.5, 1); shore.position.set(l.x, 0.04, l.z); w.scale.set(l.rx, l.rz, 1); w.position.set(l.x, 0.09, l.z);
      shore.rotation.order = w.rotation.order = 'YXZ'; shore.rotation.set(-Math.PI / 2, -l.ry, 0); w.rotation.set(-Math.PI / 2, -l.ry, 0);
      shore.userData.own = w.userData.own = true; shore.receiveShadow = w.receiveShadow = true; g.add(shore, w);
    });
    // ---- Felder ----
    var fb = new MB(), fcols = [0xe3cf52, 0xcdb46a, 0x8fae52, 0x55803f, 0x9b7b55, 0xd9c98a], made = 0, tr = 0;
    while (made < 260 && tr < 2000) {
      tr++;
      var fx2 = mnx - 600 + rn() * (mxx - mnx + 1200), fz2 = mnz - 600 + rn() * (mxz - mnz + 1200), fw = 90 + rn() * 170, fh = 70 + rn() * 130, fcol = fcols[(rn() * fcols.length) | 0], fr2 = rn() * 3;
      var td = trackDist(fx2, fz2); if (td < 75 || td > 700 || inLake(fx2, fz2, 40) || stationBlock(fx2, fz2, true)) continue;
      fb.put(new THREE.PlaneGeometry(fw, fh), fx2, 0.02 + (made % 40) * 0.0007, fz2, fcol, -Math.PI / 2, 0, fr2); made++;
    }
    var fm = new THREE.Mesh(fb.geo(), R.mat.field); fm.receiveShadow = true; fm.userData.own = true; fm.frustumCulled = false; g.add(fm);
    // ---- Hügel und Berge in der Ferne ----
    var hb = new MB(); made = 0; tr = 0;
    while (made < 45 && tr < 1200) {
      tr++;
      var hx = mnx - 1400 + rn() * (mxx - mnx + 2800), hz = mnz - 1400 + rn() * (mxz - mnz + 2800), r3 = 180 + rn() * 170, hd = trackDist(hx, hz);
      if (hd < r3 + 260 || hd > 1700) continue;
      hb.sph(1, hx, -20, hz, rn() < 0.5 ? 0x5f7f55 : 0x6a8b5e, r3, 60 + rn() * 130, r3, 10); made++;
    }
    made = 0; tr = 0;
    while (made < 8 && tr < 800) {
      tr++;
      var mx2 = mnx - 1800 + rn() * (mxx - mnx + 3600), mz2 = mnz - 1800 + rn() * (mxz - mnz + 3600), r4 = 200 + rn() * 140, h4 = 230 + rn() * 170, md = trackDist(mx2, mz2);
      if (md < r4 + 500 || md > 2000) continue;
      var hc = h4 * 0.3;
      hb.put(new THREE.ConeGeometry(r4, h4, 9, 1), mx2, h4 / 2 - 15, mz2, 0x7b8cab, 0, rn() * 3, 0);
      hb.put(new THREE.ConeGeometry(r4 * hc / h4 * 1.03, hc, 9, 1), mx2, h4 - hc / 2 - 14, mz2, 0xf3f6fb, 0, 0, 0); made++;
    }
    var hm = new THREE.Mesh(hb.geo(), R.mat.hill); hm.userData.own = true; hm.frustumCulled = false; g.add(hm);
  }

  /* ---------- Bahnhöfe ---------- */
  function boardTex(letter, name, theme) {
    var key = letter + '|' + name + '|' + theme;
    if (boardCache[key]) return boardCache[key];
    var t = tex(1024, 256, function (x, w, h) {
      var fac = theme === 'fac';
      x.fillStyle = fac ? '#0e1730' : '#ffffff'; rr(x, 0, 0, w, h, 40); x.fill();
      x.fillStyle = fac ? '#ff8a3d' : '#1c3f94'; rr(x, 12, 12, w - 24, h - 24, 30); x.fill();
      x.textBaseline = 'middle';
      if (!fac) {
        x.fillStyle = '#0e1730'; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); x.fillStyle = '#ffc94a'; x.beginPath(); x.arc(128, 128, 90, 0, 7); x.fill();
        x.fillStyle = '#0e1730'; x.textAlign = 'center'; x.font = '800 130px ' + FONT; x.fillText(letter, 128, 140);
        x.fillStyle = '#fff'; x.textAlign = 'left'; var fs = 128; x.font = '800 ' + fs + 'px ' + FONT;
        while (x.measureText(name).width > w - 300 && fs > 40) { fs -= 6; x.font = '800 ' + fs + 'px ' + FONT; }
        x.fillText(name, 270, 138);
      } else {
        x.fillStyle = '#ff9a33'; x.strokeStyle = '#0e1730'; x.lineWidth = 8; x.beginPath(); x.arc(120, 128, 70, 0, 7); x.fill(); x.stroke();
        x.fillStyle = '#5fb35a'; x.beginPath(); x.ellipse(150, 62, 26, 12, -0.4, 0, 7); x.fill(); x.stroke();
        x.fillStyle = '#0e1730'; x.textAlign = 'left'; var f2 = 140; x.font = '800 ' + f2 + 'px ' + FONT;
        while (x.measureText(name).width > w - 290 && f2 > 40) { f2 -= 6; x.font = '800 ' + f2 + 'px ' + FONT; }
        x.fillText(name, 230, 138);
      }
    });
    boardCache[key] = t; return t;
  }
  function boardMesh(letter, name, theme, w, h) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: boardTex(letter, name, theme) }));
    m.userData.own = true; return m;
  }
  function buildStation(key, name, fr, sg0, isFactory, isSource, isCustomer) {
    var g = new THREE.Group(), mb = new MB(), gl = new MB(), i;
    g.position.set(fr.sx, 0, fr.sz); g.rotation.y = -fr.a; S.scene.add(g);
    var st = { key: key, name: name, d: 0, g: g, factory: isFactory, working: false, wheel: null, belts: [], matGlow: null, glowBase: 0, occ: [] };
    st.alloc = function (x) {   // freien Lagerplatz (Kistenstapel) nahe x finden
      for (var k = 0; k < 9; k++) {
        var xx = x + (k === 0 ? 0 : (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 5.6), ok = true;
        st.occ.forEach(function (o) { if (Math.abs(o - xx) < 5.4) ok = false; });
        if (ok) { st.occ.push(xx); return xx; }
      }
      st.occ.push(x); return x;
    };
    // Bahnsteig
    mb.box(100, PLAT_TOP, 6, -38, PLAT_TOP / 2, -6.6, 0xb8b2a6);
    mb.box(100, 0.04, 0.35, -38, PLAT_TOP + 0.01, -4.0, 0xf4f1e6);
    mb.box(100, 0.5, 0.1, -38, 0.7, -3.58, 0x8f897d);
    for (i = 0; i < 6; i++) {
      var lx = -80 + i * 17;
      mb.cyl(0.09, 4.8, lx, 3.35, -9.0, 0x2d3338, 'y', 6); mb.box(0.1, 0.1, 0.9, lx, 5.7, -8.6, 0x2d3338); gl.sph(0.3, lx, 5.55, -8.2, 0xfff0c4, 1, 1, 1, 8);
    }
    // Namensschild an zwei Masten über dem Zug-Bereich
    var bx = isFactory ? -2 : -32;
    mb.cyl(0.1, 7.5, bx - 5.6, 3.75, -9.4, 0x2d3338, 'y', 6); mb.cyl(0.1, 7.5, bx + 5.6, 3.75, -9.4, 0x2d3338, 'y', 6);
    if (!isFactory) {
      mb.box(24, 7, 9, -36, 4.4, -15.5, 0xa5533c); mb.box(24.2, 1.2, 9.2, -36, 1.5, -15.5, 0xe6d7b8);
      mb.prism(25, 11.4, 3.8, 0, -36, 7.9, -15.5, 0x5b3a32);
      for (i = 0; i < 6; i++) { gl.box(1.6, 2.2, 0.1, -43 + i * 3.4 + 0.9, 5.6, -10.95, 0xffe2a0); if (i !== 2) gl.box(1.6, 2.4, 0.1, -43 + i * 3.4 + 0.9, 2.5, -10.95, 0xffe2a0); }
      mb.box(2.2, 3.2, 0.12, -36 + 4, 2.5, -10.94, 0x3a2a20);
      mb.cyl(0.6, 4, -41, 10.2, -17.5, 0x8a3f33, 'y', 8);
      if (isCustomer) { // Fähnchen für Kunden
        mb.cyl(0.08, 4.5, -26.5, 11, -12, 0x2d3338, 'y', 6); mb.box(2.2, 1.3, 0.08, -25.4, 12.6, -12, 0xe5484d);
      }
    } else {
      buildFactory(st, mb, gl);
    }
    var body = new THREE.Mesh(mb.geo(), R.mat.matte); body.castShadow = true; body.receiveShadow = true; body.userData.own = true; g.add(body);
    var glow = new THREE.Mesh(gl.geo(), R.mat.glow.clone()); glow.userData.own = true; g.add(glow); st.glowMat = glow.material;
    var nb = boardMesh(key, name, 'st', 12, 3); nb.position.set(bx, 7.4, -9.3); g.add(nb);
    if (isFactory) {
      var fb = boardMesh('E', 'Saftfabrik', 'fac', 28, 7); fb.position.set(-22, 7.8, -12.88); g.add(fb);
    }
    g.updateMatrixWorld(true);
    st.pos = function (x, y, z) { return g.localToWorld(new V3(x, y, z)); };
    return st;
  }
  /* Abstellgleis seitlich (z = +SID) mit Weichenkurven; darauf stehen wartende Wagen */
  function latF(x, slot, lat0) { return lat0 * (1 - sst(slot - SWC, slot - 0.5, x)); }
  function buildSiding(mb, A) {
    var n = A.yard.length + A.made.length, slot0 = OFF_WAG0 - OFF_WAG * A.len, xmin = slot0 - OFF_WAG * (n - 1) - SWX - 26, xe = slot0 - SWC, i, k, len = xe - xmin, rc = 0xb9bcc2;
    mb.box(len, 0.22, 3.8, (xmin + xe) / 2, 0.11, SID, 0x8d8a84);
    for (i = 0; i < len / 1.0; i++) mb.box(0.3, 0.12, 2.5, xmin + 0.5 + i, 0.27, SID, 0x4a3526);
    [-1, 1].forEach(function (sd) { mb.box(len, 0.14, 0.14, (xmin + xe) / 2, 0.35, SID + sd * 0.72, rc); });
    for (k = 0; k < n; k++) {
      var slot = slot0 - OFF_WAG * k, N = 16;
      for (i = 0; i < N; i++) {
        var xa = slot - SWC + (SWC - 0.5) * i / N, xb = slot - SWC + (SWC - 0.5) * (i + 1) / N, la = latF(xa, slot, SID), lb = latF(xb, slot, SID), ang = Math.atan2(-(lb - la), xb - xa);
        [-1, 1].forEach(function (sd) { mb.box(Math.sqrt((xb - xa) * (xb - xa) + (lb - la) * (lb - la)) + 0.06, 0.14, 0.14, (xa + xb) / 2, 0.35, (la + lb) / 2 + sd * 0.72, rc, ang); });
        if (i % 2 === 0) mb.box(0.3, 0.12, 2.5, (xa + xb) / 2, 0.27, (la + lb) / 2, 0x4a3526, ang);
      }
    }
  }
  function addSiding(st, A) {
    var mb = new MB(); buildSiding(mb, A);
    var m = new THREE.Mesh(mb.geo(), R.mat.matte); m.castShadow = m.receiveShadow = true; m.userData.own = true; m.scale.x = st.sg; st.g.add(m);
  }
  function buildFactory(st, mb, gl) {
    var i, ora = 0xf08a2c, hall = 0xf1ead9, steel = 0xc9cfd6, teal = 0x3aa893, dk = 0x2a2d33;
    mb.box(52, 11, 22, -22, 6, -24, hall); mb.box(52.2, 2.4, 22.2, -22, 2.2, -24, ora);
    for (i = 0; i < 6; i++) mb.prism(22, 8.66, 4.2, -0.5, -43.67 + i * 8.66, 11.5, -24, teal, Math.PI / 2);
    for (i = 0; i < 9; i++) gl.box(3.2, 2.4, 0.1, -43 + i * 5.2, 4.9, -12.93, 0xffe2a0);
    // Tor
    mb.box(9, 5.6, 0.3, -26, 3.4, -12.92, ora); gl.box(7.6, 4.8, 0.1, -26, 3.3, -12.74, 0x16181b);
    // Silos
    [[-56, -20], [-56, -29]].forEach(function (p) { mb.cyl(4, 18, p[0], 9.5, p[1], steel, 'y', 20); mb.cyl(4.05, 2.6, p[0], 12, p[1], ora, 'y', 20); mb.cyl(4, 2, p[0], 19.5, p[1], steel, 'y', 20, 0.6); });
    // Schornstein
    mb.cyl(1.1, 26, 1, 13.5, -30, 0x8a3f33, 'y', 14, 0.8);
    // Flaschen-Turm auf Gerüst
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { mb.cyl(0.25, 4.8, -16 + q[0] * 2.3, 13.9, -22 + q[1] * 2.3, steel, 'y', 6); });
    mb.cyl(3, 8.5, -16, 20.4, -22, ora, 'y', 20); mb.cyl(3, 2.2, -16, 25.7, -22, ora, 'y', 20, 1.1); mb.cyl(1.1, 2.2, -16, 27.9, -22, ora, 'y', 14); mb.cyl(1.3, 1, -16, 29.5, -22, teal, 'y', 14);
    mb.cyl(3.06, 3.4, -16, 20.6, -22, 0xfdf6e3, 'y', 20);
    // große Orange
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { mb.cyl(0.25, 4, -30 + q[0] * 2, 13.6, -20 + q[1] * 2, steel, 'y', 6); });
    mb.sph(4.4, -30, 19.9, -20, 0xff8a1d, 1, 1, 1, 20); mb.sph(0.9, -29.4, 24.3, -20, 0x4f9a45, 1.6, 0.6, 1, 8);
    if (S.hasBanana) {   // große Banane auf Gerüst
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { mb.cyl(0.25, 5.4, -43 + q[0] * 2, 14.3, -22 + q[1] * 2, steel, 'y', 6); });
      var bpt = [], bk, ba;
      for (bk = 0; bk <= 8; bk++) { ba = -1.15 + 2.3 * bk / 8; bpt.push(new V3(-43 + Math.sin(ba) * 5.6, 25.2 - Math.cos(ba) * 5.6 + 0.3, -22)); }
      for (bk = 0; bk < 8; bk++) mb.put(segGeo(bpt[bk], bpt[bk + 1], bk === 0 ? 0.7 : 1.55 - Math.abs(bk - 3.5) * 0.17, bk === 7 ? 0.6 : 1.55 - Math.abs(bk + 1 - 3.5) * 0.17, 8), 0, 0, 0, bk === 0 ? 0x7a8f2a : (bk === 7 ? 0x4a3a12 : 0xffd91c));
    }
    // Förderbänder
    mb.box(10, 0.3, 6, -26, 5.6, -10, steel); [-30, -22].forEach(function (x) { mb.cyl(0.18, 4.2, x, 3.4, -7.4, steel, 'y', 8); });
    [-24.5, -27.5].forEach(function (x) { [-12.4, -8.8].forEach(function (z) { mb.cyl(0.1, 1.1, x, 0.65, z, steel, 'y', 6); }); });
    // Flaschenrad
    mb.cyl(0.35, 4.5, -6, 13.75, -12.2, steel, 'y', 8);
    var wheel = new MB();
    wheel.cyl(0.5, 0.8, 0, 0, 0, dk, 'z', 12);
    for (i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2;
      wheel.box(3.4, 0.22, 0.3, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0, 0x555a60, 0).parts[wheel.parts.length - 1][1].multiply(new M4().makeRotationZ(a));
      wheel.cyl(0.5, 1.2, Math.cos(a) * 3.5, Math.sin(a) * 3.5, 0.2, 0xff8a1d, 'y', 8);
      wheel.cyl(0.18, 0.6, Math.cos(a) * 3.5, Math.sin(a) * 3.5 + 0.9, 0.2, 0xdff3e8, 'y', 6);
    }
    var wm = new THREE.Mesh(wheel.geo(), R.mat.matte); wm.position.set(-6, 17, -11.4); wm.castShadow = true; wm.userData.own = true; st.wheel = wm; st.g.add(wm);
    // Bänder (bewegte Streifen)
    [-24.5, -27.5].forEach(function (x, k) {
      var t = R.beltTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4);
      var bm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
      bm.position.set(x, 1.25, -10.6); bm.userData.own = true; bm.userData.ownTex = true; bm.receiveShadow = true; st.g.add(bm); st.belts.push(bm);
    });
  }

  /* ---------- Film aufbauen ---------- */
  var OFF_TENDER = -10.9, OFF_WAG0 = -20.6, OFF_WAG = 11.5;
  function slotLP(i) { return new V3(-3.3 + 2.2 * (i >> 1), 2.05, (i & 1) ? 0.65 : -0.65); }
  function stackLP(cx, k) { var layer = k >> 2, row = (k >> 1) & 1, col = k & 1; return new V3(cx + (col ? 1.15 : -1.15), PLAT_TOP + 0.55 + layer * 1.1, row ? -8.2 : -6.9); }
  var TAKE = [4, 5, 6, 7, 0, 1, 2, 3];  // Reihenfolge: oben/vorn zuerst
  var PUTO = [0, 1, 2, 3, 4, 5, 6, 7];

  function newCrate(kind, parent, lp) {
    var c = { kind: kind, parent: parent, lp: lp.clone(), wp: new V3(), rotY: 0, s: 1, on: true };
    S.crates.push(c); return c;
  }
  function cleanup() {
    if (!S) return;
    if (S.stationList) S.stationList.forEach(function (st) { S.scene.remove(st.g); disposeTree(st.g); });
    if (S.track) { S.scene.remove(S.track); disposeTree(S.track); S.track.traverse(function (c) { if (c.isInstancedMesh && c.dispose) c.dispose(); }); }
    S.vehicles.forEach(function (v) { S.scene.remove(v.g); disposeTree(v.g); });
    R.workers.forEach(function (w) { w.vis = false; w.g.visible = false; w.sp = null; w.free = 0; });
    for (var kk in R.crate) R.crate[kk].count = 0; R.wheels.count = 0; R.alert.visible = false;
    for (var i = 0; i < R.pf.n; i++) R.pf.age[i] = 99;
  }

  function play(level, result, host) {
    if (!mounted) return;
    if (noGL) {
      buildHudLevel(level, result);
      R.hud.style.display = 'none';
      setTimeout(function () { if (host && host.onEnd) host.onEnd(result); }, 2500);
      return;
    }
    cleanup();
    S = { level: level, result: result, host: host || {}, scene: R.scene, T: 0, hour: 0, si: -1, segEnd: 0, crates: [], acts: [], vehicles: [], stations: [], stops: [], list: [],
      cur: null, finished: false, ok: [], late: false, speed: 0, locoD: 0, camP: new V3(), camL: new V3(), camSnap: true, focus: new V3(), ended: false, stIdx: 0, working: false, workT: 0 };
    var evs = result.events || [], i;
    // Welt: Städte an ihren Kartenorten, Gleisnetz, Fahrwege (je Fahrt ein Weg in Blickrichtung des Zuges)
    var cities = [level.start];
    evs.forEach(function (ev) { if (ev.type === 'drive') cities.push(ev.to); });
    S.cities = cities;
    S.world = worldLayout(level, cities);
    S.legs = [];
    for (i = 0; i + 1 < cities.length; i++) { var lg = S.world.leg(i, cities[i], cities[i + 1]); lg.depIdx = i; lg.arrIdx = i + 1; S.legs.push(lg); }
    S.world.edges(level.edges);
    if (!S.legs.length) { var lg0 = S.world.stub(cities[0]); lg0.depIdx = 0; lg0.arrIdx = -1; S.legs.push(lg0); }
    S.curLeg = S.legs[0]; S.path = S.curLeg.path;
    buildTrack();
    S.hasBanana = JSON.stringify([level.sources || {}, level.recipes || {}, level.orders || [], level.wagons || []]).indexOf('banana') >= 0;
    // Vorberechnung: Zugliste, Abstellgleis-Wagen und Ladevorgänge je Halt
    var trainIds = [], yard = {}, stp = 0, cargoOf = {}, i2;
    level.wagons.forEach(function (w) { cargoOf[w.id] = w.cargo || null; if (w.at === 'train') trainIds.push(w.id); else (yard[w.at] = yard[w.at] || []).push(w.id); });
    S.arr = []; S.loadStack = {}; S.loadsAt = [];
    function arrive(ix) { S.arr[ix] = { len: trainIds.length, yard: (yard[cities[ix]] || []).slice(), made: [] }; S.loadsAt[ix] = []; }
    arrive(0);
    evs.forEach(function (ev, ei) {
      if (ev.type === 'drive') { stp++; arrive(stp); }
      else if (ev.type === 'load') {
        if (ev.created && trainIds.indexOf(ev.wagon) < 0) { trainIds.push(ev.wagon); S.arr[stp].made.push(ev.wagon); }
        S.loadsAt[stp].push({ ei: ei, off: OFF_WAG0 - OFF_WAG * trainIds.indexOf(ev.wagon), cargo: ev.cargo });
      }
      else if (ev.type === 'couple') { var y = yard[ev.city] || []; var q = y.indexOf(ev.wagon); if (q >= 0) y.splice(q, 1); trainIds.push(ev.wagon); }
      else if (ev.type === 'uncouple') { trainIds.pop(); (yard[ev.city] = yard[ev.city] || []).push(ev.wagon); }
    });
    var custCities = {}; (level.orders || []).forEach(function (o) { custCities[o.to] = true; });
    // Die Welt steht von Anfang an: je Stadt genau ein Bahnhof an festem Ort mit fester Ausrichtung. Der Zug fährt nur hindurch.
    // Je Besuch gibt es eine "Sicht" auf den Bahnhof: Fährt der Zug in -x der Stadtachse ein (sg=-1), werden Zug-Koordinaten gespiegelt.
    S.cityStn = {}; S.stationList = [];
    Object.keys(S.world.F).forEach(function (c) {
      var st = buildStation(c, (level.cities && level.cities[c]) || c, S.world.F[c], 1, c === level.factory, !!(level.sources && level.sources[c]), !!custCities[c]);
      st.city = c; S.cityStn[c] = st; S.stationList.push(st);
    });
    function visitView(base, sg) {
      var v = Object.create(base); v.base = base; v.sg = sg;
      v.tpos = function (x, y, z) { return base.g.localToWorld(new V3(sg * x, y, z)); };
      v.alloc = function (x) { return sg * base.alloc(sg * x); };
      return v;
    }
    for (i = 0; i < cities.length; i++) {
      var vs = visitView(S.cityStn[cities[i]], S.world.vis[i] || 1); S.stations.push(vs);
      if (S.arr[i] && (S.arr[i].yard.length || S.arr[i].made.length)) addSiding(vs, S.arr[i]);
    }
    // Zug
    var loco = makeVehicle(level.loco === 'steam' ? 'steam' : 'diesel'); S.loco = loco; S.vehicles.push(loco);
    if (level.loco === 'steam') { var td = makeVehicle('tender'); td.off = OFF_TENDER; S.tender = td; S.vehicles.push(td); }
    S.wagons = {}; var k = 0;
    var wlist = level.wagons.slice(), seen = {};
    wlist.forEach(function (w) { seen[w.id] = true; });
    evs.forEach(function (ev) {
      (ev.wagons || (ev.wagon !== undefined ? [ev.wagon] : [])).forEach(function (id) { if (!seen[id]) { seen[id] = true; wlist.push({ id: id, at: null }); } });
    });
    wlist.forEach(function (w) {
      var v = makeVehicle('wagon'); v.id = w.id; v.at = w.at; v.attached = w.at === 'train'; S.wagons[w.id] = v; S.vehicles.push(v);
      if (v.attached) { v.off = OFF_WAG0 - OFF_WAG * k; k++; } else { v.g.visible = false; }
      v.cargo = w.cargo || null;
      if (v.cargo) { for (var q = 0; q < 8; q++) v.crates.push(newCrate(CK[v.cargo] || 'o', v.g, slotLP(q))); }
    });
    S.vehicles.forEach(function (v) { S.scene.add(v.g); });
    S.locoD = S.curLeg.dA;
    // Kistenstapel an jeder Quellstadt, die zum Laden benutzt wird (am Start auch ohne Laden)
    S.stations.forEach(function (st, ix) {
      var src = level.sources && level.sources[cities[ix]], L = S.loadsAt[ix] || [], n = L.length;
      L.forEach(function (l) { S.loadStack[l.ei] = makeStack(st, st.alloc(l.off), l.cargo); });
      if (ix === 0 && src) {
        var empt = 0; level.wagons.forEach(function (w) { if (w.at === 'train' && !w.cargo) empt++; });
        for (i2 = n; i2 < Math.max(1, empt); i2++) makeStack(st, st.alloc(OFF_WAG0 - OFF_WAG * i2), src);
      }
    });
    placeYard(0);
    S.cur = null; S.hour = 0; S.late = false;
    // Segmentliste
    S.list.push({ kind: 'intro' });
    evs.forEach(function (ev, idx) { S.list.push({ kind: ev.type, ev: ev, idx: idx }); });
    var fail = null; evs.forEach(function (ev) { if (ev.type === 'fail') fail = ev; });
    S.fail = fail;
    S.list.push({ kind: fail ? 'failend' : 'win' }); S.list.push({ kind: 'tail' });
    buildHudLevel(level, result);
    R.hud.style.display = 'block';
    R.workers.forEach(function (w) { w.vis = false; w.sp = null; w.free = 0; });
    S.host.onEnd = S.host.onEnd || function () {};
    update(0); // Anfangszustand
    startLoop();
  }
  function makeStack(st, x, cargo) {
    var arr = [], k;
    for (k = 0; k < 8; k++) arr.push(newCrate(CK[cargo] || 'o', st.g, stackLP(st.sg * x, k)));
    return { crates: arr, x: x, cargo: cargo };
  }
  /* wartende Wagen (Abstellgleis) beim Ankommen an Halt i aufstellen */
  function stopOf(ix) { var L = S.curLeg; return ix === L.depIdx ? L.dA : (ix === L.arrIdx ? L.dB : undefined); }
  /* Beim Losfahren auf den Fahrweg der nächsten Strecke wechseln; stehende Wagen am Abfahrtsbahnhof mitnehmen, andere ausblenden */
  function usePath(leg, fromIdx) {
    var old = stopOf(fromIdx);
    S.vehicles.forEach(function (v) {
      if (v.kind !== 'wagon' || v.attached || !v.g.visible) return;
      if (v.standAt === fromIdx && old !== undefined) v.d = leg.dA + (v.d - old); else v.g.visible = false;
    });
    S.curLeg = leg; S.path = leg.path; S.locoD = leg.dA;
  }
  function placeYard(i) {
    var A = S.arr[i]; if (!A) return;
    A.yard.forEach(function (id, n) {
      var v = S.wagons[id]; if (!v || v.attached) return;
      var sd0 = stopOf(i); if (sd0 === undefined) return;
      v.g.visible = true; v.standAt = i; v.d = sd0 + OFF_WAG0 - OFF_WAG * (A.len + n) - SWX; v.lat = SID; v.yaw = 0;
    });
  }

  /* ---------- Akte (zeitgesteuerte Animationen) ---------- */
  function act(t0, dur, upd, end) { S.acts.push({ t0: t0, dur: Math.max(0.001, dur), upd: upd, end: end, done: false }); }
  function updateActs() {
    var a = S.acts, i;
    for (i = 0; i < a.length; i++) {
      var q = a[i]; if (q.done || S.T < q.t0) continue;
      var u = Math.min(1, (S.T - q.t0) / q.dur); q.upd(u);
      if (u >= 1) { q.done = true; if (q.end) q.end(); }
    }
    if (a.length > 80) S.acts = a.filter(function (q) { return !q.done; });
  }
  function pickWorker() { var b = null; R.workers.forEach(function (w) { if (!b || w.free < b.free) b = w; }); return b; }
  var HAND = 1.9;
  /* J: {earliest, f0, f1 (Füße, Welt), src (Welt, Kistenmitte), dst (Welt), crate, arc, done()} -> Ende-Zeit */
  function addJob(J) {
    var w = pickWorker(), t = Math.max(w.free, J.earliest), pick = 0.22, place = 0.3, a0;
    if (!w.sp) { a0 = J.f0.clone().add(S.curSt.g.localToWorld(new V3(2.4, 0, 0)).sub(S.curSt.g.localToWorld(new V3(0, 0, 0)))); } else a0 = w.sp.clone();
    var wd = a0.distanceTo(J.f0), wt = wd / 4.6;
    if (wt > 0.05) {
      act(t, wt, function (u) { w.pos.lerpVectors(a0, J.f0, u); w.vis = true; w.carrying = false; });
    } else { act(t, 0.01, function () { w.pos.copy(J.f0); w.vis = true; }); }
    var cT0 = t + wt, dist = J.f1.distanceTo(J.f0), walkT = Math.max(0.3, dist / 3.8), dur = pick + walkT + place, c = J.crate;
    var hand0 = J.f0.clone(), hand1 = J.f1.clone(); hand0.y += HAND; hand1.y += HAND;
    var ry = S.curSt.g.rotation.y, fAng = Math.atan2(-(J.f1.z - J.f0.z), J.f1.x - J.f0.x);
    act(cT0, dur, function (u) {
      var tt = u * dur;
      c.parent = null; c.rotY = ry;
      w.vis = true; w.faceTo = fAng;
      if (tt < pick) {
        var e = tt / pick; e = e * e * (3 - 2 * e);
        w.pos.copy(J.f0); w.carrying = e > 0.5; c.wp.lerpVectors(J.src, hand0, e);
      } else if (tt < pick + walkT) {
        var x = (tt - pick) / walkT; w.pos.lerpVectors(J.f0, J.f1, x); w.carrying = true; c.wp.lerpVectors(hand0, hand1, x);
      } else {
        var f = (tt - pick - walkT) / place; f = f * f * (3 - 2 * f); w.pos.copy(J.f1); w.carrying = f < 0.7;
        c.wp.lerpVectors(hand1, J.dst, f); c.wp.y += Math.sin(Math.PI * f) * (J.arc === undefined ? 1.1 : J.arc);
      }
    }, function () { w.carrying = false; if (root.Sound) root.Sound.sfx('drop'); J.done(); });
    act(cT0 + 0.05, 0.01, function () {}, function () { if (root.Sound) root.Sound.sfx('pick'); });
    w.free = cT0 + dur; w.sp = J.f1.clone();
    return cT0 + dur;
  }
  function endCrate(c, parent, lp) { c.parent = parent; c.lp.copy(lp); c.s = 1; }

  /* ---------- Segmente ---------- */
  var CAMS = [[26, 2.8, 13, -3, 2.6, 0], [-4, 5, 24, -9, 2.2, 0], [-54, 17, 22, -6, 2, 0], [38, 9, 16, -6, 3, 0]];
  function cityName(c) { return (S.level.cities && S.level.cities[c]) || c; }
  /* Zugausdehnung entlang der Lok-x-Achse (Lok bei 0, Wagen negativ) */
  function trainExt(extraMin, idx) {
    var mn = -16, mx = 14, ix = idx === undefined ? S.stIdx : idx, sd = stopOf(ix) || 0;
    S.vehicles.forEach(function (v) {
      if (v.kind !== 'wagon') mn = Math.min(mn, (v.off || 0) - 6);
      else if (v.attached) mn = Math.min(mn, v.off - 6);
      else if (v.g.visible && v.standAt === ix) mn = Math.min(mn, v.d - sd - 6);
    });
    if (extraMin !== undefined) mn = Math.min(mn, extraMin);
    return { mn: mn, mx: mx, c: (mn + mx) / 2, span: mx - mn };
  }
  /* Haltekamera: steil von vorn oben, ganzer Zug + Bahnsteig + Arbeiter sichtbar */
  function haltCam(st, ext, extraY, lookZ) {
    var d = Math.max(40, ext.span * 1.12);
    S.tgtP = st.tpos(ext.c, d * 0.74 + (extraY || 0), d * 0.58); S.tgtL = st.tpos(ext.c, 0.8, lookZ === undefined ? -4 : lookZ);
  }
  function hideWorkers() { R.workers.forEach(function (w) { w.vis = false; w.sp = null; w.free = 0; w.g.visible = false; }); }
  function beginSeg(sg) {
    var ev = sg.ev, t0 = sg.t0 = S.segEnd, st = S.stations[S.stIdx], w, i;
    S.curSt = st; sg.prog = 0; sg.cap = '';
    switch (sg.kind) {
      case 'intro':
        sg.dur = 2.4; sg.cap = 'Bahnhof ' + cityName(S.cities[0]); sg.h0 = sg.h1 = 0; break;
      case 'drive':
        hideWorkers();
        var leg = S.legs[S.stIdx]; usePath(leg, S.stIdx); sg.dur = clamp(Math.abs(leg.dB - leg.dA) / 50, 6, 22); sg.cap = 'Fahrt nach ' + cityName(ev.to);
        sg.d0 = leg.dA; sg.d1 = leg.dB; sg.h0 = ev.t0; sg.h1 = ev.t1; sg.from = st; S.stIdx++; sg.to = S.stations[S.stIdx];
        placeYard(S.stIdx);   // wartende Wagen am Ziel schon hinstellen (liegt noch weit voraus)
        break;
      case 'load': {
        w = S.wagons[ev.wagon]; sg.h0 = ev.t0; sg.h1 = ev.t1; sg.cap = CNAME[ev.cargo] + ' laden';
        var tj = t0, base0 = S.locoD;
        if (ev.created && !w.attached) {   // neuer leerer Wagen rollt vom Abstellgleis heran und kuppelt an
          var cnt = 0; S.vehicles.forEach(function (v) { if (v.kind === 'wagon' && v.attached) cnt++; });
          var toOff = OFF_WAG0 - OFF_WAG * cnt, lat0 = SID, dStart = base0 + toOff - SWX - 12;
          w.off = toOff; w.d = base0 + toOff; w.lat = 0; w.yaw = 0; w.standAt = undefined; w.g.visible = true;
          placeOn(w.g, w.d, 0.42, 3, 0, 0); w.g.updateMatrixWorld(true);   // Endlage für die Kistenwege
          sg.ext = toOff - 6; sg.cap = 'Neuer Wagen'; tj = t0 + 3.6; w.crates = [];
          (function (w) {
            w.attached = false; w.d = dStart; w.lat = lat0;
            act(t0 + 0.3, 2.5, function (u) {
              var e = u * u * (3 - 2 * u); w.d = lerp(dStart, base0 + toOff, e);
              var x = w.d - base0, l1 = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x + 0.3)), l2 = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x - 0.3));
              w.lat = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x)); w.yaw = u < 1 ? Math.atan2(-(l1 - l2), 0.6) : 0;
            }, function () { w.attached = true; w.d = base0 + toOff; w.lat = 0; w.yaw = 0; });
            act(t0 + 2.8, 0.7, function (u) { S.locoD = base0 + 0.5 * Math.sin(Math.PI * u) * (1 - u * 0.3); }, function () { S.locoD = base0; });
          })(w);
          if (root.Sound) root.Sound.sfx('clank', 2.8);
        }
        var stack = S.loadStack[sg.idx] || makeStack(st, st.alloc(w.off), ev.cargo), endT = tj + 5;
        w.g.updateMatrixWorld(true);
        w.crates = [];
        for (i = 0; i < 8; i++) (function (i) {
          var c = stack.crates[TAKE[i]], k = TAKE[i], slot = i, lp = slotLP(slot);
          var f0 = st.pos(st.sg * stack.x + (k & 1 ? 1.15 : -1.15) * 0.6, PLAT_TOP, -5.6), f1 = st.tpos(lp.x + w.off, PLAT_TOP, -4.3);
          var src = st.pos(st.sg * stack.x + (k & 1 ? 1.15 : -1.15), PLAT_TOP + 0.55 + (k >> 2) * 1.1, (k >> 1) & 1 ? -8.2 : -6.9);
          var dst = w.g.localToWorld(lp.clone());
          var e = addJob({ earliest: tj + i * 0.42, f0: f0, f1: f1, src: src, dst: dst, crate: c, arc: 1.5, done: function () { endCrate(c, w.g, lp); } });
          endT = Math.max(endT, e + 0.25); w.crates[slot] = c;
        })(i);
        w.cargo = ev.cargo; sg.dur = Math.max(5, endT - t0); break;
      }
      case 'juice': {
        sg.h0 = ev.t0; sg.h1 = ev.t1; sg.cap = 'Saft machen';
        var wl = ev.wagons.map(function (id) { return S.wagons[id]; }), inEnd = t0, jobs = 0;
        var belt = [st.pos(-24.5, 1.38 + 0.55, -8.3), st.pos(-24.5, 1.38 + 0.55, -13.3)], belt2 = [st.pos(-27.5, 1.38 + 0.55, -8.3), st.pos(-27.5, 1.38 + 0.55, -13.3)];
        wl.forEach(function (w) { w.g.updateMatrixWorld(true); });
        wl.forEach(function (w) {
          w.crates.forEach(function (c, i) {
            var lp = slotLP(i), src = w.g.localToWorld(lp.clone());
            var f0 = st.tpos(w.off + lp.x, PLAT_TOP, -4.3), f1 = st.pos(-24.5, PLAT_TOP, -6.3);
            var e = addJob({ earliest: t0 + (jobs++) * 0.18, f0: f0, f1: f1, src: src, dst: belt[0], crate: c, arc: 1.0, done: function () {
              c.parent = null; c.wp.copy(belt[0]); var tb = S.T;
              act(tb, 1.0, function (u) { c.wp.lerpVectors(belt[0], belt[1], u); c.s = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; }, function () { c.on = false; });
            } });
            inEnd = Math.max(inEnd, e + 1.0);
          });
          w.crates = [];
        });
        var wStart = inEnd - 1.1, wEnd = inEnd + 1.3;
        act(wStart, wEnd - wStart, function () { S.working = true; }, function () { S.working = false; });
        var outEnd = wEnd, n = 0;
        wl.forEach(function (w, wi) {
          var arr = [], tc = (ev.toCargo && ev.toCargo[wi]) || 'juice';
          for (var i = 0; i < 8; i++) (function (i) {
            var lp = slotLP(i), c = newCrate(CK[tc] || 'j', null, lp); c.s = 0; c.on = false; arr.push(c); var tt = wEnd + (n++) * 0.2;
            c.rotY = st.g.rotation.y;
            act(tt, 1.0, function (u) { c.on = true; c.parent = null; c.wp.lerpVectors(belt2[1], belt2[0], u); c.s = Math.min(1, u * 4); });
            w.g.updateMatrixWorld(true);
            var f0 = st.pos(-27.5, PLAT_TOP, -6.3), f1 = st.tpos(w.off + lp.x, PLAT_TOP, -4.3), dst = w.g.localToWorld(lp.clone());
            var e = addJob({ earliest: tt + 1.0, f0: f0, f1: f1, src: belt2[0], dst: dst, crate: c, arc: 1.5, done: function () { endCrate(c, w.g, lp); } });
            outEnd = Math.max(outEnd, e + 0.2);
          })(i);
          w.crates = arr; w.cargo = tc;
        });
        sg.dur = Math.max(6, outEnd - t0); break;
      }
      case 'deliver': {
        w = S.wagons[ev.wagon]; sg.h0 = sg.h1 = ev.t0; sg.cap = CNAME[ev.cargo] + ' abliefern in ' + cityName(ev.city);
        if (ev.late) { sg.dur = 1.6; S.late = true; sg.cap = 'Zu spät!'; break; }
        var cx = st.alloc(w.off), endD = t0 + 3.5; w.g.updateMatrixWorld(true);
        w.crates.forEach(function (c, i) {
          var lp = slotLP(i), k = PUTO[i], dlp = stackLP(st.sg * cx, k), src = w.g.localToWorld(lp.clone()), dst = st.g.localToWorld(dlp.clone());
          var f0 = st.tpos(w.off + lp.x, PLAT_TOP, -4.3), f1 = st.pos(st.sg * cx + (k & 1 ? 0.7 : -0.7), PLAT_TOP, -5.5);
          var e = addJob({ earliest: t0 + i * 0.32, f0: f0, f1: f1, src: src, dst: dst, crate: c, arc: 1.4, done: function () { endCrate(c, st.g, dlp); } });
          endD = Math.max(endD, e + 0.3);
        });
        w.crates = []; w.cargo = null; sg.dur = Math.max(4, endD - t0); sg.order = ev.order; break;
      }
      case 'uncouple': {
        // letzter Wagen bleibt samt Ladung stehen: Kupplung löst, Wagen rollt ein Stück aus
        w = S.wagons[ev.wagon]; sg.h0 = sg.h1 = ev.t0; sg.cap = 'Wagen abhängen'; sg.dur = 3.0;
        w.attached = false; w.d = S.locoD + w.off; w.lat = 0; w.yaw = 0; w.standAt = S.stIdx; var dw = w.d;
        act(t0 + 0.5, 1.8, function (u) { w.d = dw - 4.0 * (1 - (1 - u) * (1 - u)); }); break;
      }
      case 'couple': {
        w = S.wagons[ev.wagon]; sg.h0 = sg.h1 = ev.t0; sg.cap = 'Wagen anhängen'; sg.dur = 3.6;
        var cnt = 0; S.vehicles.forEach(function (v) { if (v.kind === 'wagon' && v.attached) cnt++; });
        var toOff = OFF_WAG0 - OFF_WAG * cnt, base = S.locoD;
        if (!w.g.visible || w.standAt !== S.stIdx) { w.g.visible = true; w.d = base + toOff - SWX; w.lat = SID; w.standAt = S.stIdx; }
        var d0 = w.d, lat0 = w.lat || 0, dest = base + toOff;
        sg.ext = toOff - 6;
        act(t0 + 0.4, 2.2, function (u) {
          var e = u * u * (3 - 2 * u); w.d = lerp(d0, dest, e);
          var x = w.d - base, l1 = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x + 0.3)), l2 = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x - 0.3));
          w.lat = lat0 * (1 - sst(toOff - SWC, toOff - 0.5, x)); w.yaw = u < 1 ? Math.atan2(-(l1 - l2), 0.6) : 0;
        }, function () { w.attached = true; w.off = toOff; w.d = base + toOff; w.lat = 0; w.yaw = 0; w.standAt = undefined; });
        act(t0 + 2.6, 0.7, function (u) { S.locoD = base + 0.5 * Math.sin(Math.PI * u) * (1 - u * 0.3); }, function () { S.locoD = base; }); break;   // Puffer-Stoß
      }
      case 'fail':
        sg.h0 = sg.h1 = ev.t0; sg.dur = 2.2; sg.cap = 'Stopp!'; S.alertOn = true;
        break;
      case 'failend':
        sg.dur = 3.2; sg.cap = ''; sg.h0 = sg.h1 = S.fail ? S.fail.t0 : S.hour; showBanner(true); break;
      case 'win':
        sg.dur = 3.4; sg.cap = 'Geschafft!'; sg.h0 = sg.h1 = S.result.endHour; showBanner(false); break;
      case 'tail':
        sg.dur = 1.5; sg.cap = S.fail ? '' : 'Geschafft!'; sg.h0 = sg.h1 = S.hour; break;
    }
    S.segEnd = t0 + sg.dur;
    if (root.Sound) { root.Sound.segment(sg.kind, S.level && S.level.loco); if (sg.kind === 'juice') root.Sound.machine(sg.dur); }
    updateHudCard(sg);
  }
  function endSeg(sg) {
    if (!sg) return;
    if (root.Sound) { if (sg.kind === 'drive') root.Sound.sfx('bell'); else if (sg.kind === 'deliver' && !sg.ev.late) root.Sound.sfx('deliver'); }
    if (sg.kind === 'deliver' && !sg.ev.late) { S.ok[sg.order] = true; hudOk(sg.order); }
    if (sg.kind === 'tail') { S.finished = true; var h = S.host; S.segEnd = Infinity; if (h.onEnd) h.onEnd(S.result); }
    if (sg.kind === 'fail') { /* bleibt stehen */ }
  }
  function nextSeg() {
    S.si++;
    if (S.si >= S.list.length) { S.segEnd = Infinity; S.cur = S.list[S.list.length - 1]; return; }
    S.cur = S.list[S.si]; beginSeg(S.cur);
  }

  /* ---------- pro Bild ---------- */
  var _sf = new V3(), _m = new M4(), _m2 = new M4(), _sv = new V3(), _col = new THREE.Color();
  function updateCamTarget(sg, u) {
    var st = S.curSt || S.stations[0], lc = S.loco.g, cam;
    switch (sg.kind) {
      case 'drive': {
        var ex = trainExt(), sp = Math.max(50, ex.span * 1.1), c = ex.c;
        if (u < 0.12) { haltCam(sg.from, trainExt(undefined, S.stIdx - 1)); }
        else if (u > 0.76) { haltCam(sg.to, ex); }
        else {
          var k = u < 0.4 ? 0 : (u < 0.58 ? 1 : 2), cm;
          cm = [[c + sp * 0.15, sp * 0.3 + 3, sp * 1.0 + 6], [c + sp * 0.75, sp * 0.28 + 3, sp * 0.85], [c - sp * 0.7, sp * 0.3 + 3, sp * 0.85]][k];
          lc.updateMatrixWorld(true); S.tgtP = lc.localToWorld(new V3(cm[0], cm[1], cm[2])); S.tgtL = lc.localToWorld(new V3(c, 2, 0));
        }
        break;
      }
      case 'intro': { var nw = 0, sum = 0; S.vehicles.forEach(function (v) { if (v.kind === 'wagon' && v.attached) { nw++; sum += v.off; } }); haltCam(st, trainExt()); break; }
      case 'load': case 'deliver': { haltCam(st, trainExt(sg.ext)); break; }
      case 'juice': {
        haltCam(st, trainExt(-36), 4, -8); break;
      }
      case 'couple': case 'uncouple': { haltCam(st, trainExt(sg.ext)); break; }
      default: haltCam(st, trainExt()); break;
    }
  }
  function updateVehicles() {
    var i, v, wc = 0, ref = S.locoD;
    S.vehicles.forEach(function (v) {
      if (v.kind === 'wagon' && !v.attached) { /* eigenes d */ }
      else v.d = ref + v.off;
      if (v.kind === 'wagon' && !v.attached && !v.g.visible) return;
      placeOn(v.g, v.d, 0.42, v.kind === 'steam' || v.kind === 'diesel' ? 4 : 3, v.lat, v.yaw);
      v.g.updateMatrixWorld(true);
      v.wheels.forEach(function (w) {
        if (wc >= 138) return;
        _m.copy(v.g.matrixWorld); _m2.makeTranslation(w.x, w.r, w.z); _m.multiply(_m2);
        _m2.makeRotationZ(-v.d / w.r); _m2.scale(_sv.set(w.r, w.r, w.r)); _m.multiply(_m2);
        R.wheels.setMatrixAt(wc, _m); R.wheels.setColorAt(wc, _col.set(w.col)); wc++;
      });
      if (v.rods) {
        var ph = -v.d / 1.0;
        v.rods.forEach(function (r) {
          var a = ph + (r[2] > 0 ? 0 : Math.PI / 2), x = Math.cos(a) * 0.55, y = Math.sin(a) * 0.55;
          r[0].position.x = 0.7 + x; r[0].position.y = 1 + y; r[1].position.x = 3 + x; r[1].position.y = 1.08 + y * 0.5; r[1].rotation.z = -y * 0.16;
        });
      }
    });
    R.wheels.count = wc; R.wheels.instanceMatrix.needsUpdate = true; if (R.wheels.instanceColor) R.wheels.instanceColor.needsUpdate = true;
  }
  var _cn = { o: 0, j: 0, b: 0, bj: 0 };
  function updateCrates() {
    var k;
    _cn.o = _cn.j = _cn.b = _cn.bj = 0;
    S.crates.forEach(function (c) {
      if (!c.on) return;
      if (c.parent) {
        if (c.parent.visible === false) return;
        _m.copy(c.parent.matrixWorld); _m2.makeTranslation(c.lp.x, c.lp.y, c.lp.z); _m.multiply(_m2);
      } else { _m.makeRotationY(c.rotY); _m.setPosition(c.wp); }
      if (c.s !== 1) _m.scale(_sv.set(c.s, c.s, c.s));
      if (_cn[c.kind] < CAP) R.crate[c.kind].setMatrixAt(_cn[c.kind]++, _m);
    });
    for (k in _cn) { R.crate[k].count = _cn[k]; R.crate[k].instanceMatrix.needsUpdate = true; }
  }
  function updateWorkers(dt) {
    R.workers.forEach(function (w) {
      if (!w.vis) { w.g.visible = false; w.prev.copy(w.pos); return; }
      w.g.visible = true; w.g.position.copy(w.pos);
      var dx = w.pos.x - w.prev.x, dz = w.pos.z - w.prev.z, sp = dt > 0 ? Math.sqrt(dx * dx + dz * dz) / dt : 0;
      if (sp > 0.4) w.faceTo = Math.atan2(-dz, dx);
      var da = w.faceTo - w.face; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      w.face += da * Math.min(1, dt * 12 + (dt === 0 ? 1 : 0)); w.g.rotation.y = w.face;
      w.phase += sp * dt * 2.2; var sw = Math.sin(w.phase) * 0.8 * Math.min(1, sp / 2);
      w.l1.rotation.z = sw; w.l2.rotation.z = -sw; w.g.position.y += Math.abs(Math.sin(w.phase)) * 0.06 * Math.min(1, sp / 2);
      var geo = w.carrying ? w.bc : w.bf; if (w.body.geometry !== geo) w.body.geometry = geo;
      w.prev.copy(w.pos);
    });
  }
  function update(dt) {
    var sg, guard = 0, u = 0;
    S.T += dt;
    while (!S.finished && S.T >= S.segEnd && guard++ < 12) { endSeg(S.cur && S.si >= 0 ? S.cur : null); if (S.finished) break; nextSeg(); }
    updateActs();
    sg = S.cur;
    if (sg) {
      u = clamp((S.T - sg.t0) / sg.dur, 0, 1); sg.prog = u;
      var prev = S.locoD;
      if (sg.kind === 'drive') { S.locoD = lerp(sg.d0, sg.d1, prof(u)); S.hour = lerp(sg.h0, sg.h1, prof(u)); }
      else { S.hour = lerp(sg.h0 === undefined ? S.hour : sg.h0, sg.h1 === undefined ? S.hour : sg.h1, u); }
      S.speed = dt > 0 ? Math.abs(S.locoD - prev) / dt : 0;
      if (root.Sound && !hold) root.Sound.drive(S.level && S.level.loco, sg.kind === 'drive' ? Math.min(1, S.speed / 40) : 0);
    }
    if (S.finished && S.cur) { /* Szene bleibt stehen */ }
    updateVehicles(); if (sg) updateCamTarget(sg, u); updateCrates(); updateWorkers(dt);
    // Fabrik
    S.stationList.forEach(function (st) {
      if (!st.factory) return;
      var on = S.curSt && S.curSt.base === st && S.working;
      st.wheelSpeed = lerp(st.wheelSpeed || 0, on ? 2.2 : 0.15, Math.min(1, dt * 3));
      if (st.wheel) st.wheel.rotation.z -= st.wheelSpeed * dt;
      st.belts.forEach(function (b, i) { b.material.map.offset.y += dt * (on ? (i ? 1.4 : -1.4) : 0); });
      st.glowK = lerp(st.glowK === undefined ? 0.7 : st.glowK, on ? 1.0 : 0.72, Math.min(1, dt * 4));
      st.glowMat.color.setRGB(st.glowK, st.glowK, st.glowK * 0.92);
      st.sm = (st.sm || 0) + dt; if (st.sm > (on ? 0.18 : 0.7)) { st.sm = 0; puff(st.pos(1, 27.5, -30), new V3((Math.random() - 0.5) * 0.8, on ? 4.2 : 2.2, (Math.random() - 0.5) * 0.8), 6, 2.5, 11, on ? 0.7 : 0.45, 0xeeeeee); }
    });
    // Dampf
    if (S.loco.kind === 'steam') {
      S.emit = (S.emit || 0) + dt; var mv = S.speed > 1;
      if (S.emit > (mv ? 0.06 : 0.22)) {
        S.emit = 0; var p0 = S.loco.g.localToWorld(new V3(5.5, 5.6, 0));
        puff(p0, new V3((Math.random() - 0.5) * 1.2, mv ? 3.6 : 2.2, (Math.random() - 0.5) * 1.2), mv ? 3.2 : 4.5, 1.2, 8, 0.6, 0xe9e6e1);
      }
    }
    updatePuffs(dt);
    // Ausrufezeichen
    var showAlert = S.alertOn && S.si >= 0 && S.list[S.si] && /fail|failend|tail/.test(S.list[S.si].kind) && S.fail;
    R.alert.visible = !!showAlert;
    if (showAlert) {
      var tgt = S.loco.g.localToWorld(new V3(-3, 8 + Math.sin(S.T * 4) * 0.3, 0)), wv = null;
      var wgs = S.vehicles.filter(function (v) { return v.kind === 'wagon' && v.attached; });
      if (S.fail && /nowagon|noorange|nothing|late/.test(S.fail.code) && wgs.length) { wgs[0].g.updateMatrixWorld(true); tgt = wgs[0].g.localToWorld(new V3(0, 6 + Math.sin(S.T * 4) * 0.3, 0)); }
      R.alert.position.copy(tgt);
    }
    // Kamera
    var cam = R.camera;
    if (S.tgtP) {
      if (S.camSnap) { S.camP.copy(S.tgtP); S.camL.copy(S.tgtL); S.camSnap = false; }
      else { var drv = S.cur && S.cur.kind === 'drive', kp = 1 - Math.exp(-dt * (drv ? 7 : 2.2)), kl = 1 - Math.exp(-dt * (drv ? 9 : 3.2)); if (dt === 0) { kp = kl = 0; } S.camP.lerp(S.tgtP, kp); S.camL.lerp(S.tgtL, kl); }
      cam.position.copy(S.camP); cam.position.y = Math.max(1.4, cam.position.y); cam.lookAt(S.camL); S.focus.copy(S.camL);
    }
    // Licht/Zeit
    applyTime(S.hour);
    R.sky.position.copy(cam.position); R.stars.position.copy(cam.position);
    R.sunSpr.position.copy(cam.position).addScaledVector(R.sunDir, 2500);
    _sf.set(Math.round(S.focus.x / 8) * 8, S.focus.y, Math.round(S.focus.z / 8) * 8); R.sunL.target.position.copy(_sf); R.sunL.position.copy(_sf).addScaledVector(R.sunDir, 220);
    R.sunL.target.updateMatrixWorld();
    hudUpdate();
  }

  /* ---------- HUD ---------- */
  var HUD = null;
  function buildHud() {
    var h = R.hud;
    var css = document.createElement('style');
    css.textContent = '.fm-p{position:absolute;box-sizing:border-box;background:rgba(255,247,230,.94);border:4px solid #0E1730;border-radius:22px}' +
      '.fm-card{position:absolute;top:0;bottom:0;box-sizing:border-box;background:#fff;border:3px solid #0E1730;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:4px;font-size:18px;font-weight:800;white-space:nowrap;overflow:hidden}' +
      '.fm-card.on{background:#FFC94A!important}.fm-mk{position:absolute;top:-1px;width:38px;height:38px;margin-left:-19px;box-sizing:border-box;border:3px solid #0E1730;border-radius:50%;background:#3DBB6C;display:flex;align-items:center;justify-content:center;z-index:2}' +
      '.fm-mk.on{background:#FFC94A}.fm-chip{display:flex;align-items:center;gap:6px;background:#fff;border:3px solid #0E1730;border-radius:14px;padding:4px 8px;font-size:22px;font-weight:800;height:54px;box-sizing:border-box;white-space:nowrap}' +
      '.fm-ok{display:none;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#3DBB6C;border:3px solid #0E1730;flex:none}' +
      '.fm-ban{position:absolute;left:190px;top:120px;width:900px;box-sizing:border-box;display:none;flex-direction:column;align-items:center;gap:8px;padding:18px 26px;background:rgba(255,247,230,.96);border:5px solid #0E1730;border-radius:26px;text-align:center}' +
      '.fm-late{color:#E5484D!important}.fm-btn{pointer-events:auto;cursor:pointer;font-family:inherit}';
    h.appendChild(css);
    h.insertAdjacentHTML('beforeend',
      '<div class="fm-p" style="left:24px;top:24px;width:266px;height:84px;padding:8px 16px;display:flex;align-items:center;gap:10px">' +
      '<svg aria-hidden="true" viewBox="-26 -26 52 52" width="52" height="52" style="display:block;flex:none"><circle r="22" fill="#FFF7E6" stroke="#0E1730" stroke-width="3"/><path id="fm-hm" d="M0,0 L0,-16" stroke="#0E1730" stroke-width="3" stroke-linecap="round"/><path id="fm-hh" d="M0,0 L0,-11" stroke="#E5484D" stroke-width="4.5" stroke-linecap="round"/><circle r="2.6" fill="#0E1730"/></svg>' +
      '<div id="fm-clock" style="font-size:44px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums">00:00</div><span style="font-size:24px;font-weight:800">Uhr</span></div>' +
      '<div id="fm-orders" class="fm-p" style="right:24px;top:24px;padding:8px 10px;display:flex;align-items:center;gap:8px;justify-content:center;height:78px"></div>' +
      '<div id="fm-ban" class="fm-ban"></div>' +
      '<div class="fm-p" style="left:24px;top:664px;width:1232px;height:112px;padding:8px 18px 8px;display:flex;align-items:center;gap:18px">' +
      '<button id="fm-back" type="button" class="fm-btn" style="height:62px;padding:0 16px;display:flex;align-items:center;gap:8px;background:#fff;border:4px solid #0E1730;border-radius:18px;box-shadow:0 5px 0 #0E1730;font-size:22px;font-weight:800;color:#0E1730;white-space:nowrap;flex:none">' + ic('back', 38) + '<span>Zum Plan</span></button>' +
      '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><div id="fm-cap" style="font-size:24px;font-weight:800;line-height:1.1;height:28px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>' +
      '<div id="fm-tl" style="position:relative;height:38px"></div><div id="fm-ticks" style="position:relative;height:22px"></div></div></div>');
    HUD = { clock: h.querySelector('#fm-clock'), hh: h.querySelector('#fm-hh'), hm: h.querySelector('#fm-hm'), orders: h.querySelector('#fm-orders'), ban: h.querySelector('#fm-ban'), cap: h.querySelector('#fm-cap'), tl: h.querySelector('#fm-tl'), ticks: h.querySelector('#fm-ticks'), back: h.querySelector('#fm-back'), ph: null, cards: [], oks: [], last: {} };
    HUD.back.addEventListener('click', function (e) {
      e.stopPropagation(); var host = S && S.host; stop(); if (host && host.onBack) host.onBack();
    });
    var tk = ''; for (var i = 0; i <= 12; i++) tk += '<span style="position:absolute;left:' + (i / 12 * 100) + '%;transform:translateX(-50%);font-size:18px;font-weight:800;line-height:22px">' + i + '</span>';
    HUD.ticks.innerHTML = tk;
  }
  function buildHudLevel(level, result) {
    var o = '', evs = result.events || [];
    HUD.oks = [];
    level.orders.forEach(function (od, i) {
      o += '<div class="fm-chip">' + cargoIcon(od.cargo, 34) + ic('arrow', 26, 16) + cc(od.to, 34) + '<span>bis ' + od.by + '</span><span class="fm-ok" id="fm-ok' + i + '">' + ic('check', 22) + '</span></div>';
    });
    HUD.orders.innerHTML = o;
    HUD.ban.style.display = 'none'; HUD.ban.innerHTML = '';
    HUD.cap.textContent = ''; HUD.clock.classList.remove('fm-late'); HUD.last = {};
    // Fahrplan-Karten aus den Ereignissen
    var map = {}, cards = [];
    evs.forEach(function (ev) {
      if (ev.type === 'fail') { if (ev.planIndex == null) return; cards.push({ type: 'fail', t0: ev.t0, t1: ev.t1, ev: ev, pi: 'f' + ev.planIndex }); return; }
      var key = 'p' + ev.planIndex, c = map[key];
      if (!c) { c = map[key] = { type: ev.type, t0: ev.t0, t1: ev.t1, ev: ev, n: 0, pi: key }; cards.push(c); }
      c.t1 = Math.max(c.t1, ev.t1); c.n++;
    });
    var h = '', loc = level.loco === 'steam' ? 'steam' : 'diesel';
    cards.forEach(function (c, i) {
      var x = c.t0 / 12 * 100, w = Math.min((c.t1 - c.t0) / 12 * 100, 100 - c.t0 / 12 * 100), inner = '';
      if (c.type === 'drive') {
        inner = ic(loc, 34, 22) + '<span style="display:flex;align-items:center;gap:3px">' + cc(c.ev.to, 24) + '<span>' + c.ev.hours + '</span></span>';
        h += '<div class="fm-card" data-i="' + i + '" style="left:' + x + '%;width:' + w + '%">' + inner + '</div>';
      } else if (c.type === 'load') {
        h += '<div class="fm-card" data-i="' + i + '" style="left:' + x + '%;width:' + w + '%;background:#DFF3E4">' + ic(c.ev.cargo === 'banana' ? 'loadB' : 'load', 24, 26) + (c.n > 1 ? '<span>' + c.n + '</span>' : '') + '</div>';
      } else if (c.type === 'juice') {
        var fc = c.ev.fromCargo || ['orange'], hb = fc.some(function (q) { return q === 'banana'; }), ho = fc.some(function (q) { return q !== 'banana'; });
        h += '<div class="fm-card" data-i="' + i + '" style="left:' + x + '%;width:' + w + '%;background:#FFE3C2">' + ic(hb && ho ? 'juicingM' : hb ? 'juicingB' : 'juicing', 28) + '</div>';
      } else {
        var icn = c.type === 'deliver' ? ic('check', 22) : (c.type === 'fail' ? ic('alert', 26) : ic('link', 26, 18));
        h += '<div class="fm-mk" data-i="' + i + '" style="left:' + x + '%;' + (c.type === 'fail' ? 'background:#E5484D;' : '') + '">' + icn + '</div>';
      }
    });
    h += '<div id="fm-ph" style="position:absolute;left:0;top:-8px;bottom:-8px;width:6px;margin-left:-3px;background:#E5484D;border:2px solid #0E1730;border-radius:4px;box-sizing:border-box;z-index:3"></div>';
    HUD.tl.innerHTML = '<div style="position:absolute;inset:0;background:rgba(14,23,48,.07);border-radius:10px"></div>' + h;
    HUD.ph = HUD.tl.querySelector('#fm-ph'); HUD.cards = cards;
    cards.forEach(function (c, i) { c.el = HUD.tl.querySelector('[data-i="' + i + '"]'); });
    var byKey = {}; cards.forEach(function (c) { byKey[c.pi] = c; });
    if (S) S.cardOf = function (ev) { return byKey[(ev.type === 'fail' ? 'f' : 'p') + ev.planIndex] || null; };
  }
  function hudOk(i) { var e = HUD.orders.querySelector('#fm-ok' + i); if (e) e.style.display = 'inline-flex'; }
  function updateHudCard(sg) {
    HUD.cap.textContent = sg.cap || '';
    HUD.cards.forEach(function (c) { if (c.el) c.el.classList.remove('on'); });
    if (sg.ev && S.cardOf) { var c = S.cardOf(sg.ev); if (c && c.el) c.el.classList.add('on'); }
  }
  function showBanner(fail) {
    var b = HUD.ban;
    if (fail) {
      b.innerHTML = '<div style="display:flex;align-items:center;gap:18px">' + ic('alert', 84) + (root.Icons ? root.Icons.fail(S.fail ? S.fail.code : 'incomplete', 96) : '') + '</div>';
      b.style.borderColor = '#E5484D';
    } else {
      var st = '', n = S.result.stars || 0; for (var i = 0; i < 3; i++) st += ic(i < n ? 'star' : 'star0', 60);
      b.innerHTML = '<div style="display:flex;gap:8px">' + st + '</div><div style="font-size:44px;font-weight:800;line-height:1.1">Geschafft! Pünktlich um ' + S.result.endHour + ' Uhr.</div>';
      b.style.borderColor = '#0E1730';
    }
    b.style.display = 'flex';
  }
  function hudUpdate() {
    var hr = S.hour, h = Math.floor(hr + 1e-6), mi = Math.floor((hr - h) * 12 + 1e-6) * 5, L = HUD.last;
    var txt = (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
    if (L.txt !== txt) { HUD.clock.textContent = txt; L.txt = txt; HUD.hh.setAttribute('transform', 'rotate(' + ((h % 12) * 30 + mi / 2) + ')'); HUD.hm.setAttribute('transform', 'rotate(' + (mi * 6) + ')'); }
    if (L.late !== S.late) { L.late = S.late; HUD.clock.classList.toggle('fm-late', S.late); }
    var pct = (clamp(hr, 0, 12) / 12 * 100).toFixed(2) + '%';
    if (L.pct !== pct && HUD.ph) { HUD.ph.style.left = pct; L.pct = pct; }
  }

  /* ---------- Render-Schleife ---------- */
  function render() { if (S && R.renderer) R.renderer.render(R.scene, R.camera); }
  function frame(now) {
    if (!looping) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
    if (hold || !S) return;
    // grobe Qualitätsregelung
    R.fa = (R.fa || 0) + dt; R.fn = (R.fn || 0) + 1;
    if (R.fn >= 90) { if (R.fa / R.fn > 0.045 && R.pr > 1) { R.pr = 1; R.renderer.setPixelRatio(1); R.renderer.setSize(W, H, false); } R.fa = 0; R.fn = 0; }
    update(dt); render();
  }
  function startLoop() {
    if (looping) return;
    looping = true; lastNow = (root.performance && performance.now) ? performance.now() : 0; rafId = requestAnimationFrame(frame);
  }
  function stop() {
    looping = false; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (root.Sound) root.Sound.drive(null, 0);
  }

  var api = {
    mount: mount, play: play, stop: stop,
    _debugHold: function (b) { hold = !!b; },
    _debugAdvance: function (sec) { if (!S) return; var n = Math.round(sec * 30); for (var i = 0; i < n; i++) update(1 / 30); render(); },
    _debugState: function () { if (!S) return null; var sg = S.cur; return { T: S.T, idx: S.si, kind: sg ? sg.kind : null, prog: sg ? sg.prog : 0, dur: sg ? sg.dur : 0, hour: S.hour, finished: S.finished, count: S.list.length, calls: R.renderer ? R.renderer.info.render.calls : 0, geos: R.renderer ? R.renderer.info.memory.geometries : 0, texs: R.renderer ? R.renderer.info.memory.textures : 0, tris: R.renderer ? R.renderer.info.render.triangles : 0 }; },
    _debugRender: function () { render(); },
    _debugPath: function () { if (!S || !S.world) return null; var pts = []; S.world.lines().forEach(function (l) { l.pts.forEach(function (p, i) { if (i % 6 === 0) pts.push([Math.round(p[0]), Math.round(p[1])]); }); }); return { pts: pts, cities: S.cities.slice(), backs: S.legs.map(function (l) { return l.loop; }), vis: S.world.vis.slice() }; },
    _debugTop: function (cx, cz, h) { var c = R.camera; R.scene.fog.far = 1e5; c.far = 9000; c.updateProjectionMatrix(); c.position.set(cx, h, cz + 1); c.lookAt(cx, 0, cz); R.sky.position.copy(c.position); R.renderer.render(R.scene, c); }
  };
  root.Film = api;
})(typeof window !== 'undefined' ? window : globalThis);
