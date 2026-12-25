/* Bauwerke, Waren und Dinos. Reine Baupläne ohne Spiellogik: eine zweite Stadt braucht nur eine andere Liste in STAEDTE.
   Jeder Schritt eines Bauwerks nennt die Ware, die dafür angeliefert werden muss, und zeichnet das Stück, das dann dazukommt.
   Vorderseite ist +z, Mitte 0/0, Grundfläche höchstens 5 x 4,6. */
// Sechseckiger Kristall mit Spitze, rx/rz neigen ihn
window.KRISTALL = T => { const flach = g => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; }, S = flach(new T.CylinderGeometry(1, .82, 1, 6)), C = flach(new T.ConeGeometry(1, 1, 6));
  return (b, col, x, y, z, r, h, rx = 0, rz = 0) => { const u = [-Math.sin(rz), Math.cos(rz) * Math.cos(rx), Math.cos(rz) * Math.sin(rx)], q = (g, c, m, l) => b.add(g, c, x + u[0] * m, y + u[1] * m, z + u[2] * m, r, l, r, { rx, rz }); q(S, col, h * .35, h * .7); q(C, col, h * .85, h * .3); }; };
window.BAUTEN = (T, G, Build) => {
  const kristall = window.KRISTALL(T), halb = new T.SphereGeometry(1, 14, 6, 0, 6.2832, 0, Math.PI / 2).toNonIndexed(), tonne = new T.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI).toNonIndexed();
  const tanne = (b, x, y, z, s) => { b.cyl(0x7a5236, x, y, z, .15 * s, .6 * s); for (const [h, w, q] of [[1.15, 1.02, 1.4], [2, .8, 1.25], [2.75, .55, 1.1]]) { b.add(G.cone, 0x2c7a5a, x, y + h * s, z, w * s, q * s, w * s); b.add(G.cone, 0xffffff, x, y + (h + q * .2) * s, z, w * .72 * s, q * .68 * s, w * .72 * s); } };
  const kopf = (b, y) => { b.add(G.puff, 0xffffff, 0, y + .95, 0, 1, .95, 1); b.add(G.cone, 0xff8a1f, 0, y + .92, 1.3, .17, .9, .17, { rx: Math.PI / 2 }); for (const q of [-.34, .34]) b.add(G.ball, 0x2b2f3a, q, y + 1.22, .86, .13, .15, .1); for (let i = -2; i < 3; i++) b.add(G.ball, 0x2b2f3a, i * .2, y + .55 + Math.abs(i) * .07, .84 - Math.abs(i) * .03, .08, .08, .07); b.cyl(0x2b2f3a, 0, y + 1.68, 0, .95, .12); b.cyl(0x2b2f3a, 0, y + 1.75, 0, .62, .95); b.cyl(0xe8442e, 0, y + 1.8, 0, .64, .22); };
  const kuppelAt = (b, y) => { b.add(halb, 0xdfe6ee, 0, y, 0, 1.62, 1.55, 1.62); b.cyl(0x7b8798, 0, y - .16, 0, 1.68, .2); b.add(G.box, 0x2b3340, 0, y + .85, .98, .62, 1.5, .5, { rx: -.62 }); b.add(G.cyl, 0xffc531, 0, y + 1.1, 1.25, .26, 1.7, .26, { rx: .95 }); b.add(G.cyl, 0x9bd8f3, 0, y + 1.62, 1.97, .22, .05, .22, { rx: .95 }); };
  const sockel = b => { b.rbox(0x35566f, 0, 0, 0, 4.2, .2, 1.7, .06); b.rbox(0xffc531, 0, .02, .84, 1.3, .16, .06, .02); };
  const steine = {
    amethyst: b => { sockel(b); b.add(G.ball, 0x6b6478, 0, .35, 0, 1.7, .5, .75); for (const [c, x, r, h, rx, rz] of [[0x9a55e0, 0, .5, 2.7, 0, 0], [0xb57af2, -.7, .4, 2.1, .1, .4], [0x8240cc, .75, .42, 2.2, -.1, -.4], [0xcfa2ff, -.3, .3, 1.5, .5, .15], [0xcfa2ff, .45, .3, 1.4, .5, -.25], [0xa765ea, -1.2, .28, 1.4, 0, .8], [0xa765ea, 1.2, .28, 1.4, 0, -.8]]) kristall(b, c, x, .35, .05, r, h, rx, rz); },
    bergkristall: b => { sockel(b); b.add(G.ball, 0x8b95a6, 0, .35, 0, 1.6, .45, .75); for (const [c, x, r, h, rx, rz] of [[0xd9f4ff, .1, .55, 3.1, 0, -.08], [0xa9e2f7, -.8, .36, 1.9, 0, .5], [0xbfeafa, .85, .36, 2, .1, -.45], [0xffffff, -.35, .3, 1.7, .4, .15], [0x8fd6f2, 1.3, .24, 1.1, 0, -.9], [0x8fd6f2, -1.3, .24, 1.1, 0, .9]]) kristall(b, c, x, .35, .05, r, h, rx, rz); },
    goldstein: b => { sockel(b); for (const [c, x, y, z, w, h, d] of [[0xffc531, -.35, .95, 0, 1.15, .85, .75], [0xffd75e, .65, .8, .1, .85, .65, .65], [0xf2a81e, .1, 1.6, -.05, .7, .55, .5], [0xffe08a, -1, .6, .2, .5, .4, .45], [0xf2a81e, 1.25, .5, -.1, .45, .35, .4]]) b.add(G.ball, c, x, y, z, w, h, d); }
  };
  const pickOf = a => a[Math.floor(Math.random() * a.length)], O = { rx: Math.PI / 2 };
  const shuffle = a => { for (let i = a.length; i-- > 1;) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const tree = (b, x, y, z, s) => { b.cyl(0x8b5e3c, x, y, z, .13 * s, .8 * s); b.add(G.ball, 0x4fae4a, x, y + 1.4 * s, z, .85 * s, .85 * s, .85 * s); b.add(G.ball, 0x6cc65a, x + .25 * s, y + 1.95 * s, z, .55 * s, .55 * s, .55 * s); };
  const bone = (b, col, p, q, r, r2 = r) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); b.add(G.cyl, col, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, r * 1.35, l, r2 * 1.35, { rx: Math.acos(d[1] / l), ry: Math.atan2(d[0], d[2]) }); };
  const schaukel = (t, i) => .62 * Math.sin(t * 2.1 + i * 1.3);
  const pad = (b, col, w, d, h = .22) => b.rbox(col, 0, 0, 0, w, h, d, .06);

  /* ---------- Dino-Skelette ---------- */
  const IV = 0xfff0cf, DK = 0xe3cfa2;
  const skeleton = (b, spine, ribs, legs) => {
    b.rbox(0x35566f, 0, 0, 0, 4.2, .2, 1.7, .06); b.rbox(0xffc531, 0, .02, .84, 1.3, .16, .06, .02);
    for (let i = 0; i < spine.length - 1; i++) { const [x, y, r] = spine[i], [u, v, s] = spine[i + 1]; bone(b, IV, [x, y, 0], [u, v, 0], r * .62); b.add(G.box, DK, u, v + s * .7, 0, s * .9, s * 1.7, s * .8); }
    for (const [x, y, h, w] of ribs) for (const s of [-1, 1]) { bone(b, IV, [x, y, 0], [x + .05, y - h * .3, s * w], .055); bone(b, IV, [x + .05, y - h * .3, s * w], [x + .12, y - h, s * w * .55], .05); }
    for (const [x, y, z, kx, ky, fx] of legs) { bone(b, IV, [x, y, z * .5], [kx, ky, z], .1); bone(b, IV, [kx, ky, z], [fx, .28, z], .075); b.rbox(IV, fx + .14, .18, z, .44, .14, .24, .04); }
  };
  const dinos = {
    trex: b => { skeleton(b, [[-2, 1.5, .1], [-1.5, 1.42, .13], [-1, 1.5, .17], [-.5, 1.65, .22], [0, 1.8, .24], [.45, 2, .22], [.8, 2.35, .19], [1.05, 2.7, .17]], [[-.15, 1.75, .75, .34], [.12, 1.85, .85, .38], [.38, 1.97, .8, .36], [.6, 2.12, .6, .3]], [[-.55, 1.6, .34, -.15, 1, -.5], [-.55, 1.6, -.34, -.05, 1, .15]]);
      b.rbox(IV, 1.5, 2.55, 0, 1.05, .42, .5, .12); b.rbox(IV, 1.45, 2.25, 0, .85, .16, .42, .06, { rz: -.18 }); for (const s of [-1, 1]) { b.add(G.ball, 0x39424e, 1.35, 2.83, s * .22, .13, .12, .08); bone(b, IV, [.65, 2, s * .28], [.95, 1.75, s * .3], .05); } for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.add(G.cone, 0xffffff, 1.35 + i * .19, 2.5, s * .2, .06, .2, .06, { rx: Math.PI }); },
    langhals: b => { skeleton(b, [[-2, .75, .08], [-1.5, 1.1, .12], [-1, 1.5, .18], [-.4, 1.75, .24], [.2, 1.75, .24], [.65, 1.85, .2], [.95, 2.3, .16], [1.15, 2.85, .13], [1.35, 3.4, .11]], [[-.45, 1.75, .8, .4], [-.2, 1.78, .9, .44], [.05, 1.78, .9, .44], [.3, 1.78, .8, .4]], [[-.7, 1.6, .42, -.75, .95, -.75], [-.7, 1.6, -.42, -.6, .95, -.6], [.5, 1.7, .4, .5, 1, .5], [.5, 1.7, -.4, .62, 1, .68]]);
      b.rbox(IV, 1.62, 3.36, 0, .62, .26, .32, .1); for (const s of [-1, 1]) b.add(G.ball, 0x39424e, 1.55, 3.55, s * .15, .08, .08, .05); },
    dreihorn: b => { skeleton(b, [[-1.9, .8, .1], [-1.45, 1.05, .14], [-.95, 1.35, .19], [-.4, 1.5, .23], [.15, 1.48, .23], [.6, 1.4, .2]], [[-.55, 1.48, .75, .42], [-.28, 1.5, .85, .46], [0, 1.5, .85, .46], [.28, 1.45, .75, .42]], [[-.75, 1.35, .42, -.65, .8, -.75], [-.75, 1.35, -.42, -.55, .8, -.6], [.5, 1.3, .42, .55, .8, .5], [.5, 1.3, -.42, .7, .8, .68]]);
      b.add(G.cyl, DK, .85, 1.75, 0, .78, .12, .78, { rz: Math.PI / 2 - .4 }); b.add(G.cyl, IV, .92, 1.7, 0, .58, .12, .58, { rz: Math.PI / 2 - .4 }); b.rbox(IV, 1.35, 1.1, 0, .95, .5, .5, .14, { rz: -.2 }); b.add(G.cone, 0xffffff, 1.8, 1.55, 0, .1, .4, .1, { rz: -.5 }); for (const s of [-1, 1]) { b.add(G.cone, 0xffffff, 1.45, 1.95, s * .25, .11, .95, .11, { rz: -.85 }); b.add(G.ball, 0x39424e, 1.35, 1.45, s * .24, .1, .1, .06); } }
  };

  /* ---------- Boote für den Bootshafen ---------- */
  const hullOf = (b, col, l, w, h, y = 0) => { b.rbox(col, -.25, y, 0, l - .8, h, w, .16); b.add(G.cone, col, l / 2 - .55, y + h * .52, 0, h * .55, 1, w * .5, { rz: -Math.PI / 2 }); };
  const boats = {
    segelboot: b => { hullOf(b, 0xe8442e, 4, 1.3, .6); b.box(0xfff1d6, -.3, .58, 0, 2.6, .08, .95); b.rbox(0xffffff, -.7, .62, 0, 1, .4, .75, .1); b.box(0x8b5e3c, .25, .6, 0, .1, 3.4, .1); for (let i = 0; i < 6; i++) { b.box(i % 2 ? 0xffffff : 0x3f9bf0, -.02 - (1.7 - i * .27) / 2, .95 + i * .46, 0, 1.7 - i * .27, .47, .06); if (i < 5) b.box(0xfff1d6, .38 + (1.1 - i * .2) / 2, .9 + i * .46, 0, 1.1 - i * .2, .47, .06); } },
    motorboot: b => { hullOf(b, 0xffffff, 4, 1.4, .7); b.box(0x2f7fd1, -.25, .3, 0, 3.24, .16, 1.42); b.rbox(0xffffff, -.1, .7, 0, 1.6, .7, 1.05, .14); b.box(0x7cc4e8, .1, .92, 0, 1.3, .34, 1.09); b.rbox(0x2f7fd1, -.2, 1.4, 0, 1.6, .12, 1.15, .05); b.box(0xffc531, -1.6, .7, 0, .5, .3, .9); b.box(0x39424e, -1.95, .1, 0, .3, .75, .35); },
    uboot: b => { b.add(G.puff, 0xffc531, 0, .75, 0, 2, .72, .72); b.rbox(0xffc531, .1, 1.3, 0, .95, .7, .6, .15); b.box(0xe8442e, .1, 1.9, 0, .1, .7, .1); b.box(0xe8442e, .25, 2.5, 0, .4, .14, .14); for (const x of [-.7, .1, .9]) for (const s of [-1, 1]) { b.add(G.cyl, 0xffffff, x, .85, s * .66, .24, .1, .24, O); b.add(G.cyl, 0x4fb9e3, x, .85, s * .7, .17, .1, .17, O); } b.box(0xe8442e, -1.95, .3, 0, .5, .9, .12); b.box(0xe8442e, -1.95, .7, 0, .5, .12, 1.1); }
  };
  const horse = (b, x, y, z, col, a) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u, y + v, z - s * u], q = (col, u, v, w, h, d, o = 0) => { const p = P(u, v); b.box(col, p[0], p[1], p[2], w, h, d, { ry: a, rz: o }); }; q(col, 0, .5, .75, .36, .28); q(col, .38, .72, .22, .5, .2, -.35); q(col, .58, 1.08, .36, .2, .2); q(0xe8442e, 0, .82, .3, .08, .32); q(0xffc531, .25, .95, .1, .34, .12, -.35); for (const u of [-.28, .28]) q(col, u, .08, .1, .45, .24); };

  /* ---------- Waren ---------- */
  const blade = (b, a, r0, l, z = 0) => { const c = Math.cos(a), s = Math.sin(a); b.add(G.box, 0xffffff, c * (r0 + l * .5), s * (r0 + l * .5), z, l, .3, .1, { rz: a }); b.add(G.box, 0xe8442e, c * (r0 + l * .9), s * (r0 + l * .9), z, l * .16, .31, .12, { rz: a }); };
  const rocketAt = (b, up) => { const P = (x, y) => up ? [0, x + 2.6] : [x, .75], R = up ? {} : { rz: -Math.PI / 2 }, c = (col, x, r, h, g = G.cyl) => { const p = P(x); b.add(g, col, p[0], p[1], 0, r, h, r, R); };
    c(0xffffff, -.1, .7, 3.6); c(0xe8442e, -1.3, .73, .4); c(0xe8442e, .9, .73, .3); c(0xe8442e, 2.3, .7, 1.3, G.cone); c(0x39424e, -2.1, .5, .5, G.taper);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, u = Math.cos(a) * .85, v = Math.sin(a) * .85; up ? b.add(G.box, 0xe8442e, u, .95, v, .7, 1.2, .1, { ry: -a }) : b.add(G.box, 0xe8442e, -1.6, .75 + u, v, 1.2, .1, .7, { rx: a }); }
    const w = P(.2); b.add(G.cyl, 0xffc531, w[0], up ? w[1] : w[1], .68, .36, .12, .36, O); b.add(G.cyl, 0x4fb9e3, w[0], w[1], .72, .26, .12, .26, O); };
  const goods = {
    logs: { f: b => { for (const [y, z] of [[.23, -.46], [.23, 0], [.23, .46], [.63, -.23], [.63, .23]]) { b.add(G.cyl, 0xb9803f, 0, y, z, .23, 2.3, .23, { rz: Math.PI / 2 }); b.add(G.cyl, 0xf2d3a0, 0, y, z, .17, 2.34, .17, { rz: Math.PI / 2 }); } }, zug: 1, bit: [.9, .72, .45] },
    brick: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.2, .14, 1.2); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) for (const z of [-.29, .29]) b.box((x + y + (z > 0)) % 2 ? 0xe0603f : 0xc94f33, -.78 + x * .52, .14 + y * .3, z, .49, .28, .55); }, zug: 1, bit: [.88, .38, .25] },
    steel: { f: b => { for (const [y, z] of [[0, -.42], [0, 0], [0, .42], [.42, -.2], [.42, .2]]) { b.box(0x7f93a6, 0, y, z, 2.3, .09, .34); b.box(0x9fb3c4, 0, y + .08, z, 2.3, .22, .09); b.box(0x7f93a6, 0, y + .3, z, 2.3, .09, .34); } }, zug: 1, bit: [.65, .72, .8] },
    glass: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.1, .16, 1.1); for (const z of [-.36, 0, .36]) { b.box(0xffffff, 0, .16, z, 1.9, 1.15, .1); b.box(0x7fd0f2, 0, .26, z, 1.7, .95, .14); } }, zug: 1, bit: [.6, .88, 1] },
    plants: { f: b => { for (const x of [-.75, 0, .75]) { b.add(G.cyl, 0xc9603c, x, .2, 0, .3, .4, .3); b.cyl(0x8b5e3c, x, .35, 0, .07, .5); b.add(G.ball, x ? 0x4fae4a : 0x7dca61, x, 1.1, 0, .42, .5, .42); } }, zug: 1, bit: [.4, .75, .35] },
    slide: { f: b => { b.box(0xffc531, 0, .5, 0, 2.3, .12, .8, { rz: .35 }); for (const z of [-.42, .42]) b.box(0xe8442e, 0, .55, z, 2.3, .3, .1, { rz: .35 }); for (const z of [-.3, .3]) b.box(0x3f9bf0, .95, 0, z, .12, .95, .12); }, zug: 1, bit: [1, .8, .2] },
    turm: { f: b => { b.add(G.cyl, 0xffffff, 0, .5, 0, .46, 4.2, .46, { rz: Math.PI / 2 }); b.add(G.cyl, 0xe8442e, 1.7, .5, 0, .48, .4, .48, { rz: Math.PI / 2 }); for (const x of [-1.3, .9]) b.box(0xa9743f, x, 0, 0, .3, .2, 1.1); }, schwer: 1, bit: [1, 1, 1] },
    fluegel: { f: b => { for (const [y, z] of [[.05, -.4], [.05, .4], [.4, 0]]) { b.rbox(0xffffff, 0, y, z, 3.6, .24, .5, .1); b.rbox(0xe8442e, 1.95, y, z, .5, .25, .52, .1); } }, schwer: 1, bit: [1, 1, 1] },
    rakete: { f: b => rocketAt(b, false), schwer: 1, bit: [1, .5, .3] },
    trex: { f: dinos.trex, schwer: 1 }, langhals: { f: dinos.langhals, schwer: 1 }, dreihorn: { f: dinos.dreihorn, schwer: 1 },
    stoff: { f: b => { for (const [y, z, c] of [[.3, -.36, 0xe8442e], [.3, .36, 0xffffff], [.85, 0, 0x3f9bf0]]) { b.add(G.cyl, c, 0, y, z, .32, 2.1, .32, { rz: Math.PI / 2 }); b.add(G.cyl, 0xa9743f, 0, y, z, .1, 2.35, .1, { rz: Math.PI / 2 }); } }, zug: 1, bit: [1, .95, .9] },
    pferde: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.3, .14, 1.3); horse(b, -.55, .14, -.2, 0xffffff, 0); horse(b, .55, .14, .25, 0xc98f56, 0); }, zug: 1, bit: [1, .8, .3] },
    segelboot: { f: boats.segelboot, schwer: 1 }, motorboot: { f: boats.motorboot, schwer: 1 }, uboot: { f: boats.uboot, schwer: 1 },
    schnee: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.3, .14, 1.3); for (const [x, y, z, q] of [[-.72, .5, -.28, .42], [0, .5, -.3, .42], [.72, .5, -.28, .42], [-.7, .5, .32, .42], [.02, .5, .32, .42], [.72, .5, .32, .42], [-.35, 1.05, 0, .42], [.37, 1.05, 0, .42], [0, 1.55, 0, .36]]) b.add(G.puff, y > .9 ? 0xffffff : 0xe6eef8, x, y, z, q, q, q); }, zug: 1, bit: [1, 1, 1] },
    eis: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.2, .14, 1.2); for (const [x, y, z] of [[-.72, 0, -.3], [0, 0, -.3], [.72, 0, -.3], [-.72, 0, .3], [0, 0, .3], [.72, 0, .3], [-.36, 1, 0], [.36, 1, 0]]) { b.rbox((x > 0) ^ (z > 0) ? 0x9be0f5 : 0x7fd0ee, x, .15 + y * .58, z, .66, .55, .55, .07); b.box(0xe8fbff, x - .12, .55 + y * .58, z + .28, .22, .07, .02); } }, zug: 1, bit: [.7, .92, 1] },
    tannen: { f: b => { b.box(0xa9743f, 0, 0, 0, 2.3, .14, 1.2); for (const x of [-.72, 0, .72]) { b.cyl(0xc9603c, x, .14, 0, .26, .3); tanne(b, x, .3, 0, .42); } }, zug: 1, bit: [.3, .65, .45] },
    kopf: { f: b => { b.rbox(0xa9743f, 0, 0, 0, 2.2, .14, 1.4, .04); kopf(b, .05); }, schwer: 1, bit: [1, 1, 1] },
    kuppel: { f: b => { b.box(0xa9743f, 0, 0, 0, 3, .16, 1.2); kuppelAt(b, .35); }, schwer: 1, bit: [.85, .9, 1] },
    amethyst: { f: steine.amethyst, schwer: 1 }, bergkristall: { f: steine.bergkristall, schwer: 1 }, goldstein: { f: steine.goldstein, schwer: 1 },
    conc: { pump: 'mixer', bit: [.67, .69, .72] },
    water: { pump: 'tank', col: 0x4fb9e3, bit: [.35, .75, .95] },
    fuel: { pump: 'tank', col: 0xff8a1f, bit: [1, .55, .15] }
  };

  /* ---------- Bauwerke ---------- */
  const types = {
    haus() {
      const C = shuffle([0xff7a5c, 0xffd34d, 0x5bb8f0, 0xb27be0, 0xff86b0, 0x7ed067]), roof = pickOf([0x3f9e8c, 0xe2604a, 0x3f7fb5]), F = 1.65, W = 3.4;
      const floor = i => b => { const y = .2 + i * F, h = W / 2; b.rbox(C[i], 0, y, 0, W, F, W, .1); b.rbox(0xffffff, 0, y + F - .16, 0, W + .16, .16, W + .16, .05);
        for (const q of [-.8, .8]) { if (i || q > 0) b.winS(0xffffff, q, y + .85, h, .92, .92).winS(i ? 0xffe08a : 0x8ad0f0, q, y + .85, h + .02, .7, .7); b.winE(0xffffff, h, y + .85, q, .92, .92).winE(i ? 0x8ad0f0 : 0xffe08a, h + .02, y + .85, q, .7, .7); } if (!i) b.winS(0x8a4f35, -.8, y + .68, h, .85, 1.3); };
      return { titel: 'Haus', h: 5.6, steps: [['conc', 0, b => { pad(b, 0xcfd3d6, W + .4, W + .4); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0xb8bec3, x * 1.35, .2, z * 1.35, .3, 1.4, .3); }], ['brick', .2, floor(0)], ['brick', .2 + F, floor(1)],
        ['logs', .2 + 2 * F, b => { const y = .2 + 2 * F; b.add(G.roof, roof, 0, y, 0, W + .7, 1.7, W + .7); b.box(0xb5533c, -.9, y + .4, -.4, .42, 1.5, .42); }]] };
    },
    windrad() {
      return { titel: 'Windrad', h: 9.4, steps: [['conc', 0, b => { b.add(G.taper, 0xcfd3d6, 0, .3, 0, 1.5, .6, 1.5); }], ['turm', .5, b => { b.add(G.taper, 0xffffff, 0, 3.7, 0, .55, 6.6, .55); b.add(G.cyl, 0xe8442e, 0, 1.4, 0, .53, .5, .53); b.rbox(0xffffff, 0, 6.7, .1, .8, .8, 1.5, .2); b.winS(0x3f7fb5, 0, 1.1, .5, .4, .8); }], ['fluegel', 7, null]],
        dreh: { step: 2, at: [0, 7.1, 1.05], v: 1.5, f: b => { for (let i = 0; i < 3; i++) blade(b, i * 2.0944 + .5, .2, 2.5); b.add(G.ball, 0xffc531, 0, 0, .1, .36, .36, .36); } } };
    },
    spielplatz() {
      return { titel: 'Spielplatz', h: 4.2, steps: [['logs', 0, b => { pad(b, 0xf7e2ae, 4.8, 4.4, .16); for (const x of [-1.9, -.5]) for (const z of [-1.5, -.1]) b.box(0xa9743f, x, .1, z, .18, 2.6, .18); b.box(0xc98f56, -1.2, 1.35, -.8, 1.7, .14, 1.7); for (let i = 0; i < 4; i++) b.box(0xc98f56, -1.2, .35 + i * .27, .05, 1.2, .1, .1); }],
        ['slide', .4, b => { b.box(0xffc531, .75, .82, -.8, 2.9, .12, .8, { rz: -.48 }); for (const z of [-1.22, -.38]) b.box(0xe8442e, .75, .86, z, 2.9, .3, .1, { rz: -.48 }); b.add(G.roof, 0x3f9bf0, -1.2, 2.65, -.8, 2.1, 1, 2.1); b.box(0xffffff, -1.2, 1.5, -1.6, 1.4, .5, .08); }],
        ['steel', .1, b => { for (const x of [-1.6, 1.9]) for (const s of [-1, 1]) b.box(0x35c4c4, x, .1, 1.3 + s * .45, .13, 2.35, .13, { rx: -s * .38 }); b.box(0x35c4c4, .15, 2.32, 1.3, 3.8, .14, .14); }],
        ['plants', .1, b => { tree(b, 2, .1, -1.6, .95); tree(b, -2.1, .1, 1.8, .7); for (const [x, c] of [[2.1, 0xf27fa0], [1.6, 0xffc531], [2.2, 0xffffff]]) b.add(G.ball, c, x, .3, .1 + (x - 1.6), .2, .2, .2); }]],
        extra: [-.7, 1].map((x, i) => ({ step: 2, at: [x, 2.35, 1.3], f: b => { for (const q of [-.28, .28]) b.box(0x4d5564, q, -1.6, 0, .05, 1.6, .05); b.rbox(0xe8442e, 0, -1.67, 0, .75, .12, .4, .04); }, zug: (m, t) => { m.rotation.x = -schaukel(t, i); } })) };
    },
    schwimmbad() {
      return { titel: 'Schwimmbad', h: 3.6, steps: [['conc', 0, b => { pad(b, 0xdfe6ea, 5, 4.6, .16); for (const [x, z, w, d] of [[-.4, -1.3, 3.7, .3], [-.4, 1.5, 3.7, .3], [-2.1, .1, .3, 3.1], [1.3, .1, .3, 3.1]]) b.rbox(0xb8c4cc, x, .1, z, w, .6, d, .05); }],
        ['brick', .1, b => { for (let i = 0; i < 9; i++) for (const z of [-1.3, 1.5]) b.box(i % 2 ? 0xffffff : 0x3f9bf0, -2.04 + i * .41, .7, z, .41, .1, .42); for (let i = 0; i < 6; i++) for (const x of [-2.1, 1.3]) b.box(i % 2 ? 0xffffff : 0x3f9bf0, x, .7, -.9 + i * .41, .42, .1, .41); b.box(0x7f93a6, -.4, .1, -1.75, .7, 2, .16); b.box(0xffffff, -.4, 2.05, -1.1, .6, .12, 1.7); }],
        ['slide', .1, b => { b.box(0xffc531, 1.0, .85, .5, 1.9, .12, .7, { rz: .55 }); for (const z of [.12, .88]) b.box(0xe8442e, 1.0, .9, z, 1.9, .28, .09, { rz: .55 }); for (const z of [.2, .8]) b.box(0x3f9bf0, 1.95, .1, z, .14, 1.4, .14); for (const [x, z, c] of [[2, -1.5, 0xe8442e], [2, 1.9, 0xffc531]]) { b.cyl(0xffffff, x, .1, z, .05, 1.5); b.add(G.cone, c, x, 1.75, z, .75, .5, .75); } }],
        ['water', .15, b => { b.box(0x4fb9e3, -.4, .15, .1, 3.15, .42, 2.55); b.box(0x8fdcf5, -1, .57, -.4, .9, .02, .1); b.box(0x8fdcf5, -.1, .57, .7, 1.1, .02, .1); b.add(G.cyl, 0xff86b0, -1.2, .68, .6, .36, .16, .36); b.add(G.cyl, 0x4fb9e3, -1.2, .7, .6, .18, .16, .18); }]] };
    },
    leuchtturm() {
      const ring = (b, i) => { const r = 1.35 - i * .12; b.add(G.cyl, i % 2 ? 0xffffff : 0xe8442e, 0, 1 + i * 1.05, 0, r, 1.05, r); };
      return { titel: 'Leuchtturm', h: 9.2, steps: [['conc', 0, b => { b.add(G.taper, 0xb7ab9c, 0, .3, 0, 2.3, .6, 2.1); for (const [x, z] of [[-1.7, 1], [1.6, .9], [-1.4, -1.3]]) b.add(G.ball, 0xcfc8bd, x, .25, z, .55, .45, .5); }], ['brick', .5, b => { for (let i = 0; i < 3; i++) ring(b, i); b.winS(0x8a4f35, 0, 1.15, 1.36, .75, 1.2); }], ['brick', 3.6, b => { for (let i = 3; i < 6; i++) ring(b, i); b.winS(0x8ad0f0, 0, 4.4, 1.05, .5, .6); }],
        ['glass', 6.7, b => { b.add(G.cyl, 0x39424e, 0, 6.85, 0, 1.1, .2, 1.1); b.add(G.cyl, 0xfff0a0, 0, 7.4, 0, .6, 1, .6); for (let i = 0; i < 6; i++) b.box(0x39424e, Math.cos(i * 1.047) * .66, 6.9, Math.sin(i * 1.047) * .66, .08, 1, .08); b.add(G.cone, 0xe8442e, 0, 8.3, 0, .95, .8, .95); }]],
        dreh: { step: 3, at: [0, 7.4, 0], v: 1.3, y: 1, f: b => { for (const s of [0, 1]) for (let i = 0; i < 4; i++) b.add(G.box, [0xfff4b8, 0xffefa0, 0xffe98a, 0xffe373][i], (s ? -1 : 1) * (.9 + i * .6), 0, 0, .5, .14 + i * .12, .14 + i * .12); } } };
    },
    burg() {
      const ST = 0xb9bfc9, SD = 0xa3abb8, zin = (b, x, y, z, n, w, along) => { for (let i = 0; i < n; i++) { const o = -w / 2 + (i + .5) * w / n; b.box(ST, x + (along ? o : 0), y, z + (along ? 0 : o), along ? w / n * .6 : .3, .32, along ? .3 : w / n * .6); } };
      return { titel: 'Burg', h: 6.4, steps: [['conc', 0, b => pad(b, 0x9a8f80, 4.9, 4.5, .2)], ['brick', .2, b => { for (const s of [-1, 1]) { b.box(SD, 0, .2, s * 1.7, 3.4, 1.7, .35); zin(b, 0, 1.9, s * 1.7, 6, 3, true); b.box(SD, s * 1.9, .2, 0, .35, 1.7, 3); zin(b, s * 1.9, 1.9, 0, 5, 2.8, false); } }],
        ['brick', .2, b => { for (const x of [-1.9, 1.9]) for (const z of [-1.7, 1.7]) { b.cyl(ST, x, .2, z, .62, 2.9); b.cyl(SD, x, 3, z, .74, .35); } b.rbox(ST, 0, .2, -.5, 1.7, 3.6, 1.6, .05); zin(b, 0, 3.8, .2, 4, 1.7, true); b.winS(0x39424e, 0, 2.7, .3, .4, .7); }],
        ['logs', .2, b => { b.winS(0x5b3a25, 0, .95, 1.9, 1.3, 1.5); for (let i = 0; i < 4; i++) b.box(0x8a5530, -.45 + i * .3, .22, 1.9, .24, 1.35, .08); for (const x of [-1.9, 1.9]) for (const z of [-1.7, 1.7]) b.add(G.cone, 0x3f7fb5, x, 3.95, z, .85, 1.3, .85); b.box(0x8b5e3c, 0, 3.8, -.5, .1, 2.3, .1); b.box(0xe8442e, .5, 5.4, -.5, .95, .6, .05); }]] };
    },
    pirat() {
      return { titel: 'Piratenschiff', h: 6.6, steps: [['logs', 0, b => { pad(b, 0xf7e2ae, 5, 4.4, .16); b.rbox(0x9a5f35, -.1, .15, 0, 3.4, 1.1, 1.9, .2); b.add(G.cone, 0x9a5f35, 2, .8, 0, .55, 1.1, .95, { rz: -Math.PI / 2 }); b.box(0xffc531, -.1, .85, 0, 3.44, .14, 1.94); for (const x of [-1, 0, 1]) b.winS(0x39424e, x, .5, .96, .36, .3); }],
        ['logs', 1.1, b => { b.rbox(0xb9803f, -1.5, 1.2, 0, 1, .8, 1.9, .08); b.box(0xffc531, -1.5, 2, 0, 1.1, .1, 2); for (const [x, h] of [[-.6, 4.6], [.9, 3.8]]) b.box(0x8b5e3c, x, 1.2, 0, .16, h, .16); b.box(0x8b5e3c, 2.3, 1.25, 0, 1.4, .12, .12, { rz: .35 }); }],
        ['stoff', 2.2, b => { for (const [x, y, w] of [[-.6, 2.4, 2.4], [-.6, 4, 1.8], [.9, 2.3, 2]]) { b.box(0xffffff, x + .16, y, 0, .1, 1.25, w); b.box(0xe8442e, x + .17, y + .45, 0, .1, .35, w + .02); b.box(0x8b5e3c, x + .05, y + 1.22, 0, .1, .1, w + .3); } b.box(0x2b2f3a, -.95, 5.75, 0, .7, .5, .06); b.box(0xffffff, -.95, 5.9, .04, .2, .2, .04); }],
        ['plants', .1, b => { for (const [x, z] of [[-2, 1.6], [1.9, -1.6]]) { b.cyl(0xa9743f, x, .1, z, .13, 1.9); for (let i = 0; i < 5; i++) b.box(0x4fae4a, x + Math.cos(i * 1.257) * .5, 1.95, z + Math.sin(i * 1.257) * .5, 1.1, .1, .32, { ry: -i * 1.257 }); } b.rbox(0x8a5530, 1.4, .1, 1.6, .8, .5, .5, .08); b.rbox(0xffc531, 1.4, .55, 1.6, .66, .18, .4, .06); }]] };
    },
    delfine() {
      return { titel: 'Delfinbecken', h: 4.4, steps: [['conc', 0, b => { b.add(G.cyl, 0xdfe6ea, 0, .12, 0, 2.5, .24, 2.3); b.add(G.cyl, 0xb8c4cc, 0, .5, 0, 2.1, .7, 1.95); }], ['glass', .3, b => { b.add(G.cyl, 0x8fdcf5, 0, .85, 0, 2.14, .9, 1.99); b.add(G.cyl, 0xffffff, 0, 1.34, 0, 2.22, .12, 2.06); }], ['brick', .2, b => { for (const [x, w] of [[-1.5, 1.2], [1.5, 1.2]]) { b.rbox(0xe0603f, x, .2, -1.75, w, 1.9, .7, .06); b.rbox(0xffffff, x, 2.1, -1.75, w + .1, .16, .8, .04); } b.box(0x3f9bf0, 0, 2.5, -1.75, 4.2, .8, .16); for (let i = 0; i < 5; i++) b.add(G.ball, 0xffffff, -1.4 + i * .7, 2.9, -1.64, .14, .14, .06); }],
        ['water', 1.2, b => { b.add(G.cyl, 0x3fb4e6, 0, 1.36, 0, 2, .12, 1.84); b.add(G.cyl, 0x8fdcf5, .5, 1.43, .4, .5, .02, .3); b.add(G.cyl, 0x8fdcf5, -.7, 1.43, -.5, .4, .02, .25); }]],
        dreh: { step: 3, at: [0, 1.4, 0], v: 1.1, y: 1, f: b => { for (let i = 0; i < 3; i++) { const a = i * 2.094, x = Math.cos(a) * 1.2, z = Math.sin(a) * 1.1, r = -a + Math.PI / 2; for (const [u, y, sz, t] of [[-.42, .28, .24, .7], [0, .5, .3, 0], [.42, .3, .24, -.7]]) b.add(G.puff, 0x7f9fc4, x + Math.cos(r) * u, y, z - Math.sin(r) * u, .36, sz * .8, sz * .8, { ry: r, rz: t }); b.add(G.cone, 0x6b8ab0, x, .82, z, .12, .34, .06, { ry: r }); b.box(0x6b8ab0, x - Math.cos(r) * .72, .02, z + Math.sin(r) * .72, .22, .1, .5, { ry: r }); } } } };
    },
    karussell() {
      const COL = [0xe8442e, 0xffffff, 0x3f9bf0, 0xffc531];
      return { titel: 'Karussell', h: 5.4, steps: [['conc', 0, b => { b.add(G.cyl, 0xe3d8c6, 0, .15, 0, 2.45, .3, 2.3); b.add(G.cyl, 0xff86b0, 0, .36, 0, 2.2, .16, 2.05); }], ['steel', .4, b => { b.cyl(0xffd34d, 0, .4, 0, .45, 3.1); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5; b.cyl(0xffffff, Math.cos(a) * 1.95, .4, Math.sin(a) * 1.8, .07, 3); } }], ['pferde', .5, null], ['stoff', 3.3, b => { for (let i = 0; i < 12; i++) { const a = i * .5236; b.box(COL[i % 4], Math.cos(a) * 2.05, 3.05, Math.sin(a) * 1.92, .1, .5, 1.1, { ry: -a }); } b.add(G.cone, 0xe8442e, 0, 4.1, 0, 2.35, 1.3, 2.2); b.add(G.cone, 0xffffff, 0, 4.45, 0, 1.25, .75, 1.17); b.add(G.ball, 0xffc531, 0, 4.9, 0, .22, .26, .22); }]],
        dreh: { step: 2, at: [0, .45, 0], v: .8, y: 1, f: b => { for (let i = 0; i < 5; i++) { const a = i * 1.2566, x = Math.cos(a) * 1.3, z = Math.sin(a) * 1.25; horse(b, x, .15 + (i % 2) * .25, z, [0xffffff, 0xc98f56, 0x8fdcf5, 0xffe08a, 0xff86b0][i], -a - Math.PI / 2); b.cyl(0xffc531, x, 0, z, .05, 2.7); } } } };
    },
    huette() {
      const W = 3.8, D = 3.1, HO = pickOf([0xa8683c, 0xb9803f, 0x97592f]), LA = pickOf([0xe8442e, 0x3f9e6a, 0x3f7fb5]), f = D / 2;
      return { titel: 'Skihütte', h: 5.3, steps: [['conc', 0, b => { pad(b, 0xcfd6de, 4.8, 4.4, .12); b.rbox(0xe6e1d8, 0, .1, -.2, W, 1.4, D, .06); b.winS(0x5b3a25, -.9, .75, f - .2, .8, 1.25); }], ['logs', 1.4, b => { for (let i = 0; i < 5; i++) b.rbox(i % 2 ? HO : HO + 0x0b0a08, 0, 1.4 + i * .34, -.2, W + .2, .36, D + .2, .1); b.box(0x7a4a2c, 0, 1.42, f + .2, W, .12, .8); b.box(HO, 0, 1.54, f + .56, W, .4, .08); }],
        ['glass', .8, b => { b.winS(0xffd98a, .85, .85, f - .19, 1, .7); for (const q of [-.95, .95]) { b.winS(LA, q, 2.3, f - .08, 1.15, .72); b.winS(0xffe08a, q, 2.3, f - .06, .66, .66); b.winE(LA, W / 2 + .11, 2.3, q * .8 - .2, 1.05, .7); b.winE(0xffe08a, W / 2 + .13, 2.3, q * .8 - .2, .62, .62); } b.box(0xe8442e, 0, 1.92, f + .58, W * .94, .15, .16); }],
        ['logs', 3, b => { b.add(G.roof, 0x7a4a2c, 0, 3, -.1, D + 1.5, 1.6, W + 1.2, { ry: Math.PI / 2 }); b.add(G.roof, 0xffffff, 0, 3.24, -.1, D + 1.55, 1.55, W + 1.05, { ry: Math.PI / 2 }); b.box(0x8d8a86, 1.1, 3.4, -.4, .46, 1.7, .46); b.box(0xffffff, 1.1, 5.1, -.4, .54, .14, .54); for (const [x, c] of [[-1.95, 0xe8442e], [-2.15, 0x3f9bf0], [2, 0xffc531]]) b.box(c, x, .12, f + .1, .12, 1.8, .05, { rx: -.14 }); }]] };
    },
    iglu() {
      return { titel: 'Iglu', h: 3.4, steps: [['schnee', 0, b => { b.add(G.cyl, 0xf4f8fd, 0, .06, 0, 2.55, .12, 2.35); b.add(halb, 0xffffff, 0, .1, -.3, 1.95, 2.1, 1.85); for (const y of [.5, .95, 1.4, 1.8]) { const r = Math.sqrt(1 - ((y - .1) / 2.1) ** 2) + .012; b.add(G.cyl, 0xbcd3ea, 0, y, -.3, 1.95 * r, .045, 1.85 * r); } }],
        ['schnee', .1, b => { b.add(tonne, 0xf4f8fd, .1, .1, 1.7, .85, 1.3, 1, { rx: -Math.PI / 2, rz: Math.PI / 2 }); b.add(G.cyl, 0xf4f8fd, .1, .15, 1.72, .86, 1.24, .95, { rx: Math.PI / 2 }); b.add(G.cyl, 0x39506e, .1, .2, 2.32, .58, .08, .62, { rx: Math.PI / 2 }); b.add(halb, 0xf4f8fd, -1.8, .08, 1.1, .75, .8, .7); }],
        ['eis', .1, b => { for (const a of [.75, -.1]) { const x = Math.cos(a) * 1.72, z = -.3 + Math.sin(a) * 1.63; b.add(G.ball, 0x7fd0ee, x, 1, z, .34, .34, .34); } for (const [x, z, h] of [[1.9, 1.5, 1.7], [2.2, 1.1, 1.2], [1.6, 1.8, 1]]) kristall(b, 0x9be0f5, x, .1, z, .24, h, 0, (1.9 - x) * .6); }],
        ['tannen', .1, b => { tanne(b, -2, .1, -1.5, .85); tanne(b, 1.9, .1, -1.6, .72); b.cyl(0x7a4a2c, -.95, .1, 2.2, .06, 1.2); b.add(G.ball, 0xffd34d, -.95, 1.4, 2.2, .2, .24, .2); }]] };
    },
    schneemann() {
      return { titel: 'Riesen-Schneemann', h: 6.6, steps: [['schnee', 0, b => { b.add(G.cyl, 0xf4f8fd, 0, .06, 0, 2.4, .12, 2.2); b.add(G.puff, 0xffffff, 0, 1.3, 0, 1.75, 1.45, 1.7); }], ['schnee', 2.3, b => { b.add(G.puff, 0xffffff, 0, 3.15, 0, 1.3, 1.15, 1.25); for (const y of [2.6, 3.05, 3.5]) b.add(G.ball, 0x2b2f3a, 0, y, y > 3.4 ? 1.18 : 1.24, .14, .14, .1); for (const s of [-1, 1]) { b.add(G.box, 0x7a4a2c, s * 1.75, 3.75, .1, 1.5, .13, .13, { rz: s * .55 }); b.add(G.box, 0x7a4a2c, s * 2.25, 4.25, .1, .5, .1, .1, { rz: s * 1.4 }); } }],
        ['kopf', 4, b => kopf(b, 3.95)], ['stoff', 3.7, b => { b.add(G.cyl, 0xe8442e, 0, 4.12, 0, 1.05, .34, 1.02); b.rbox(0xe8442e, .55, 2.95, 1.12, .42, 1.2, .16, .06); for (const y of [3.1, 3.5]) b.box(0xffffff, .55, y, 1.2, .43, .16, .04); }]] };
    },
    eisbahn() {
      return { titel: 'Eisbahn', h: 3.6, steps: [['logs', 0, b => { pad(b, 0xdbe4ee, 5, 4.6, .12); for (const s of [-1, 1]) { b.rbox(0xffffff, 0, .1, s * 2, 4.7, .62, .18, .04); b.rbox(0xe8442e, 0, .66, s * 2, 4.75, .14, .24, .04); b.rbox(0xffffff, s * 2.3, .1, 0, .18, .62, 4, .04); b.rbox(0xe8442e, s * 2.3, .66, 0, .24, .14, 4.1, .04); } }],
        ['water', .1, b => { b.box(0xa9e0f5, 0, .1, 0, 4.5, .18, 3.9); for (const [x, z, a] of [[-1, .6, .5], [.8, -.8, -.4], [.5, .9, .2], [-.8, -.9, -.7]]) b.box(0xeefaff, x, .275, z, 1.3, .015, .06, { ry: a }); b.add(G.cyl, 0x6fb7e6, 0, .28, 0, .62, .015, .62); b.add(G.cyl, 0xa9e0f5, 0, .285, 0, .54, .018, .54); }],
        ['steel', .1, b => { for (const x of [-2.3, 2.3]) for (const z of [-2, 2]) { b.cyl(0x4d5564, x, .1, z, .07, 2.9); b.add(G.ball, 0xfff3b0, x, 3.1, z, .22, .22, .22); } for (const s of [-1, 1]) { b.box(0xe8442e, s * 1.9, .28, -.5, .08, .75, .08); b.box(0xe8442e, s * 1.9, .28, .5, .08, .75, .08); b.box(0xe8442e, s * 1.9, .98, 0, .08, .08, 1.08); } }],
        ['stoff', 2, b => { const C = [0xe8442e, 0xffc531, 0x3f9bf0, 0x46c07a]; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; b.box(C[i % 4], -2.2 + u * 4.4, 2.45 - Math.sin(u * 3.14) * .5, s * 2, .3, .32, .04); } for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const u = (i + .5) / 7; b.box(C[(i + 1) % 4], s * 2.3, 2.45 - Math.sin(u * 3.14) * .45, -1.9 + u * 3.8, .04, .32, .3); } }]] };
    },
    rodelbahn() {
      return { titel: 'Rodelbahn', h: 4.6, steps: [['logs', 0, b => { pad(b, 0xf1f6fc, 5, 4.6, .12); for (const x of [-2.2, -.9]) for (const z of [-.7, .7]) b.box(0x8a5530, x, .1, z, .2, 3.9, .2); b.box(0xc98f56, -1.55, 2.25, 0, 1.6, .16, 1.7); for (let i = 0; i < 7; i++) b.box(0xc98f56, -2, .3 + i * .29, .84, .8, .1, .1); b.box(0xb9803f, -1.55, 2.4, -.75, 1.5, .5, .1); }],
        ['schnee', .2, b => { b.box(0xf1f6fc, .5, .95, 0, 3.7, .42, 1.25, { rz: -.62 }); b.add(G.roof, 0xe3ecf6, -.1, .1, 0, 2.1, 1.5, 1.5); b.rbox(0xffffff, 2.1, .08, 0, .8, .2, 1.5, .08); }],
        ['eis', .3, b => { for (const z of [-.66, .66]) b.box(0x7fd0ee, .5, 1.12, z, 3.75, .5, .16, { rz: -.62 }); b.box(0x9be0f5, .5, 1.35, 0, 3.66, .06, 1.1, { rz: -.62 }); }],
        ['tannen', .1, b => { b.add(G.roof, 0xe8442e, -1.55, 3.9, 0, 2.1, .8, 2.1); b.add(G.roof, 0xffffff, -1.55, 4.05, 0, 2.15, .75, 1.95); tanne(b, .3, .1, -1.75, .8); tanne(b, 1.9, .1, -1.7, .62); b.box(0x4d5564, 2.3, .1, -1, .08, 1.7, .08); b.box(0xffc531, 2.02, 1.35, -1, .55, .4, .05); }]] };
    },
    sternwarte() {
      return { titel: 'Sternwarte', h: 6.4, steps: [['conc', 0, b => { b.add(G.cyl, 0xcfd6de, 0, .12, 0, 2.4, .24, 2.2); b.add(G.taper, 0xb6bfcc, 0, .45, 0, 2.05, .5, 2); }], ['brick', .5, b => { b.cyl(0xffffff, 0, .5, 0, 1.45, 2.9); b.cyl(0x6a5fb8, 0, 2.75, 0, 1.48, .26); b.winS(0x4a3f8c, 0, 1.25, 1.42, .8, 1.35); for (const a of [.6, 2.54]) b.add(G.ball, 0xffe08a, Math.cos(a) * 1.4, 2, Math.sin(a) * 1.4, .22, .28, .18); }],
        ['steel', 3.3, b => { b.cyl(0x7b8798, 0, 3.4, 0, 2, .16); for (let i = 0; i < 12; i++) { const a = i * .5236; b.box(0x4d5564, Math.cos(a) * 1.92, 3.55, Math.sin(a) * 1.92, .07, .55, .07); b.box(0x4d5564, Math.cos(a + .26) * 1.88, 4.05, Math.sin(a + .26) * 1.88, .07, .07, 1.02, { ry: -a - .26 }); } b.cyl(0xffffff, 0, 3.5, 0, 1.5, .5); }], ['kuppel', 4, null]],
        dreh: { step: 3, at: [0, 4.2, 0], v: .22, y: 1, f: b => kuppelAt(b, 0) } };
    },
    schanze() {
      return { titel: 'Skischanze', h: 6.4, steps: [['conc', 0, b => { pad(b, 0xe9eff6, 5, 4.6, .16); for (const x of [-2.2, -1.5]) for (const z of [-.6, .6]) b.rbox(0xb6bfcc, x, .1, z, .5, .3, .5, .05); }], ['steel', .2, b => { for (const x of [-2.3, -1.5]) for (const z of [-.6, .6]) b.box(0xe8442e, x, .2, z, .16, 4.7, .16); for (let y = .9; y < 4.8; y += .8) { for (const z of [-.6, .6]) b.box(0xf4694f, -1.9, y, z, .8, .1, .1); for (const x of [-2.3, -1.5]) b.box(0xf4694f, x, y, 0, .1, .1, 1.2); } b.box(0xe8442e, -.2, .2, -.55, .14, 2.5, .14); b.box(0xe8442e, -.2, .2, .55, .14, 2.5, .14); b.box(0xe8442e, .55, .2, 0, .16, 1.4, 1.1); }],
        ['logs', 1.5, b => { b.box(0xb9803f, -1.9, 4.6, 0, 1.2, .16, 1.6); b.box(0xb9803f, -.45, 3.05, 0, 3.5, .16, 1.3, { rz: -.85 }); b.box(0xb9803f, .75, 1.6, 0, .7, .16, 1.3); b.add(G.roof, 0x3f7fb5, -1.95, 5.75, 0, 1.4, .6, 1.8); for (const z of [-.7, .7]) b.box(0x8a5530, -2.35, 4.7, z, .12, 1.1, .12); }],
        ['schnee', .2, b => { b.box(0xffffff, -.42, 3.16, 0, 3.4, .12, 1, { rz: -.85 }); b.box(0xffffff, .77, 1.76, 0, .7, .1, 1); b.add(G.roof, 0xffffff, 1.75, .14, 0, 3.6, .9, 1.5, { ry: Math.PI / 2 }); for (const [z, c] of [[-1.9, 0xe8442e], [1.9, 0xffc531]]) { b.cyl(0xffffff, 2.2, .1, z, .05, 2.2); b.box(c, 1.85, 1.75, z, .7, .45, .05); } }]] };
    },
    rakete() {
      return { titel: 'Rakete', h: 5.8, start: true, steps: [['conc', 0, b => { pad(b, 0xb8bec3, 4.8, 4.4, .2); b.add(G.cyl, 0x6b7586, .3, .24, 0, 1.5, .1, 1.5); for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xffc531 : 0x39424e, -2.1 + i * .6, .2, 2, .6, .04, .28); }],
        ['steel', .2, b => { for (const z of [-.5, .5]) for (const x of [-2, -1.4]) b.box(0xe8442e, x, .2, z, .14, 5.2, .14); for (let y = .8; y < 5.4; y += .75) { b.box(0xf4694f, -1.7, y, .5, .75, .1, .1); b.box(0xf4694f, -1.7, y, -.5, .75, .1, .1); b.box(0xf4694f, -1.4, y, 0, .1, .1, 1); } b.box(0xffc531, -.9, 4, 0, 1.1, .16, .4); }],
        ['rakete', .3, null], ['fuel', .2, b => { b.add(G.cyl, 0xff8a1f, 1.9, .9, -1.3, .5, 1.4, .5); b.add(G.ball, 0xffa64d, 1.9, 1.6, -1.3, .5, .35, .5); b.box(0x39424e, 1.1, .25, -.8, 1.7, .12, .12, { ry: -.6 }); }]],
        dreh: { step: 2, at: [.3, .3, 0], v: 0, f: b => rocketAt(b, true) } };
    }
  };

  const heli = b => { b.add(G.puff, 0xffc531, .3, 0, 0, 1.25, .95, .95); b.add(G.puff, 0x9bd8f3, .85, .1, 0, .85, .7, .8); b.box(0xffc531, -1.7, .05, 0, 2.2, .3, .3); b.box(0xe8442e, -2.7, .05, 0, .5, 1, .14); b.cyl(0x39424e, .1, .8, 0, .12, .5); for (const s of [-1, 1]) { b.box(0x39424e, .2, -1.25, s * .7, 2.2, .1, .1); for (const x of [-.3, .7]) b.box(0x39424e, x, -1.2, s * .65, .08, .55, .08); } };
  const rotor = b => { b.box(0x39424e, 0, 0, 0, 5.6, .06, .26); b.box(0x39424e, 0, 0, 0, .26, .06, 5.6); };
  return { schaukel, goods, types, heli, rotor, shuffle, boats, STAEDTE: {
    stadt: { name: 'Ampelstadt', bauwerke: ['haus', 'windrad', 'spielplatz', 'schwimmbad', 'burg', 'rakete'], dinos: ['trex', 'langhals', 'dreihorn'], start: ['logs', 'brick', 'steel'] },
    hafen: { name: 'Hafenstadt', hafen: true, bauwerke: ['haus', 'leuchtturm', 'windrad', 'pirat', 'delfine', 'karussell'], dinos: ['segelboot', 'uboot', 'motorboot'], start: ['stoff', 'brick', 'pferde'] },
    berg: { name: 'Bergdorf', bauwerke: ['huette', 'iglu', 'schneemann', 'eisbahn', 'rodelbahn', 'sternwarte', 'schanze'], dinos: ['amethyst', 'bergkristall', 'goldstein'], start: ['schnee', 'logs', 'eis'] } } };
};
