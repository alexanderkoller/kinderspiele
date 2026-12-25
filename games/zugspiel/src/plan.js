/* Planungsansicht (Aufgabe A). Global `Plan`. Reines HTML/SVG/CSS, ES5.
   Plan.mount(container, host) / Plan.show(levelIdx, opts) / Plan.hide()
   host = { onPlay(levelIdx, plan), onMenu() } ; opts = { plan, failIndex, failText, stars } */
(function (root) {
  'use strict';

  var INK = '#0E1730', PAPER = '#FFF7E6', LANT = '#FFC94A', SIG = '#E5484D', NIGHT = '#16233F', GREEN = '#3DBB6C';
  var PX = 78, X0 = 24, STRIP_W = 1026;   // timeline scale (px per hour), origin x, strip width

  /* ---------- icons ---------- */
  var WAGON_G = '<rect x="2" y="-48" width="86" height="34" rx="5" fill="#C98B4B" stroke="#0E1730" stroke-width="2"/><path d="M24,-48 v34 M45,-48 v34 M66,-48 v34" stroke="#0E1730" stroke-width="2" opacity=".45"/><rect x="-8" y="-20" width="106" height="6" rx="3" fill="#0E1730"/><circle cx="20" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="20" cy="-10" r="2.5" fill="#E8E2D0"/><circle cx="70" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="70" cy="-10" r="2.5" fill="#E8E2D0"/>';
  function wagonAt(x) { return '<g transform="translate(' + x + ' 0)">' + WAGON_G + '</g>'; }
  var ORANGE = '<circle cx="0" cy="-2" r="15" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="5.25" cy="-17" rx="6.75" ry="3.3" fill="#5FB35A"/>';
  var BOTTLE = '<path d="M-8,-5 Q-8,-11 -4,-12.5 V-18 H4 V-12.5 Q8,-11 8,-5 V8 Q8,12 4,12 H-4 Q-8,12 -8,8 Z" fill="#FFB020" stroke="#A8601A" stroke-width="1.6" stroke-linejoin="round"/><rect x="-5.5" y="-24" width="11" height="6.5" rx="2.5" fill="#4FD1B5" stroke="#2A8F7A" stroke-width="1.2"/><rect x="-6.6" y="-2" width="13.2" height="8.5" rx="1.5" fill="#FFF7E6"/><path d="M-4.6,-9 V-5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>';
  var STEAM = '<rect x="-4" y="-78" width="50" height="9" rx="4" fill="#0E1730"/><rect x="0" y="-70" width="42" height="56" rx="6" fill="#E5484D"/><rect x="8" y="-62" width="24" height="20" rx="4" fill="#FFC94A"/><rect x="34" y="-52" width="68" height="36" rx="12" fill="#E5484D"/><rect x="78" y="-70" width="13" height="20" rx="2" fill="#0E1730"/><rect x="74" y="-74" width="21" height="7" rx="3" fill="#0E1730"/><circle cx="60" cy="-34" r="12" fill="#FFF7E6"/><circle cx="104" cy="-36" r="6" fill="#FFC94A" stroke="#0E1730" stroke-width="2"/><rect x="-2" y="-20" width="108" height="9" rx="3" fill="#0E1730"/><path d="M106,-18 l12,14 h-12 z" fill="#0E1730"/><circle cx="16" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="16" cy="-10" r="2.5" fill="#E8E2D0"/><circle cx="50" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="50" cy="-10" r="2.5" fill="#E8E2D0"/><circle cx="84" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="84" cy="-10" r="2.5" fill="#E8E2D0"/>';
  var DIESEL = '<rect x="38" y="-76" width="22" height="9" rx="4" fill="#FFB020" stroke="#0E1730" stroke-width="2"/><path d="M2,-18 V-52 Q2,-64 14,-64 H70 L96,-48 Q112,-44 112,-32 V-18 z" fill="#2F6FB5" stroke="#0E1730" stroke-width="2.5" stroke-linejoin="round"/><path d="M2,-34 H112 V-26 H2 z" fill="#FFC94A"/><rect x="10" y="-57" width="20" height="16" rx="3" fill="#CFE6FF" stroke="#0E1730" stroke-width="2"/><rect x="36" y="-57" width="20" height="16" rx="3" fill="#CFE6FF" stroke="#0E1730" stroke-width="2"/><path d="M72,-58 L90,-47 L72,-47 z" fill="#CFE6FF" stroke="#0E1730" stroke-width="2" stroke-linejoin="round"/><circle cx="104" cy="-30" r="6" fill="#FFF7E6" stroke="#0E1730" stroke-width="2"/><rect x="-2" y="-20" width="116" height="8" rx="3" fill="#0E1730"/><circle cx="20" cy="-8" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="20" cy="-8" r="2.5" fill="#E8E2D0"/><circle cx="46" cy="-8" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="46" cy="-8" r="2.5" fill="#E8E2D0"/><circle cx="76" cy="-8" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="76" cy="-8" r="2.5" fill="#E8E2D0"/><circle cx="98" cy="-8" r="9" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="98" cy="-8" r="2.5" fill="#E8E2D0"/>';
  var STAR_P = '<path d="M24,3 l6.5,13.5 l14.5,2 l-10.5,10.3 l2.5,14.7 l-13,-7 l-13,7 l2.5,-14.7 l-10.5,-10.3 l14.5,-2 z" ';
  var ICONS = {
    orange: { vb: [-24, -28, 48, 48], g: ORANGE },
    banana: { vb: [-24, -28, 48, 48], g: '<path d="M-14,-9 C-15,8 2,17 18,6 C20,4 19.5,0 17,0.5 C5,6 -5,2 -8,-12 Z" fill="#FFD93B" stroke="#A8801A" stroke-width="2" stroke-linejoin="round"/><path d="M-11,-8 C-10,2 -2,9 8,8" fill="none" stroke="#FFF2A8" stroke-width="2" stroke-linecap="round"/><path d="M-11,-11 l-2,-7" stroke="#6B5A1E" stroke-width="4.5" stroke-linecap="round"/><circle cx="18" cy="3" r="1.8" fill="#6B5A1E"/>' },
    bananajuice: { vb: [-20, -36, 40, 56], g: '<g transform="scale(1.5)">' + BOTTLE.replace(/#FFB020/g, '#FFE45C').replace(/#A8601A/g, '#A8801A') + '</g>' },
    juice: { vb: [-20, -36, 40, 56], g: '<g transform="scale(1.5)">' + BOTTLE + '</g>' },
    wagon: { vb: [-10, -52, 118, 56], g: WAGON_G },
    steam: { vb: [-6, -82, 130, 86], g: STEAM },
    diesel: { vb: [-6, -82, 130, 86], g: DIESEL },
    load: { vb: [-10, -110, 110, 114], g: '<circle cx="45" cy="-92" r="11" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="48.85" cy="-103" rx="4.95" ry="2.42" fill="#5FB35A"/><path d="M45,-76 v12 M37,-70 l8,8 l8,-8" fill="none" stroke="#0E1730" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' + WAGON_G },
    makejuice: { vb: [-30, -30, 60, 60], g: '<circle cx="-14" cy="0" r="10" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="-10.5" cy="-10" rx="4.5" ry="2.2" fill="#5FB35A"/><path d="M0,0 h8 M5,-5 l5,5 l-5,5" fill="none" stroke="#0E1730" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(20 2) scale(1.1)">' + BOTTLE + '</g>' },
    check: { vb: [-30, -30, 60, 60], g: '<path d="M-18,2 l12,12 l24,-28" fill="none" stroke="#3DBB6C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>' },
    checkw: { vb: [0, 0, 24, 24], g: '<path d="M4,13 l5,5 l11,-12" fill="none" stroke="#FFF7E6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' },
    arrow: { vb: [0, 0, 40, 24], g: '<path d="M3,12 H33 M24,4 l10,8 l-10,8" fill="none" stroke="#0E1730" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' },
    arrowdown: { vb: [0, 0, 24, 24], g: '<path d="M12,3 V19 M5,12 l7,8 l7,-8" fill="none" stroke="#6B7490" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' },
    flag: { vb: [0, 0, 24, 24], g: '<path d="M5,22 V3" stroke="#0E1730" stroke-width="3" stroke-linecap="round"/><path d="M6,4 h13 l-4,5 l4,5 h-13 z" fill="#E5484D" stroke="#0E1730" stroke-width="2" stroke-linejoin="round"/>' },
    play: { vb: [0, 0, 60, 60], g: '<path d="M20,12 L48,30 L20,48 z" fill="#FFF7E6" stroke="#0E1730" stroke-width="4" stroke-linejoin="round"/>' },
    star: { vb: [0, 0, 48, 48], g: STAR_P + 'fill="#FFC94A" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/>' },
    starOff: { vb: [0, 0, 48, 48], g: STAR_P + 'fill="#2A3D68" stroke="#6F86B8" stroke-width="3" stroke-linejoin="round"/>' },
    backToLevels: { vb: [0, 0, 60, 60], g: '<path d="M50 30H10M27 13L10 30L27 47" fill="none" stroke="#0E1730" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>' },
    trash: { vb: [0, 0, 24, 24], g: '<path d="M5,7 H19 M9,7 V4 H15 V7 M7,7 L8,21 H16 L17,7" fill="none" stroke="#0E1730" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' },
    undo: { vb: [0, 0, 24, 24], g: '<path d="M9,6 L5,10 L9,14 M5,10 H14 A5,5 0 0 1 14,20 H9" fill="none" stroke="#0E1730" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    x: { vb: [0, 0, 24, 24], g: '<path d="M6,6 L18,18 M18,6 L6,18" stroke="#FFF7E6" stroke-width="4" stroke-linecap="round"/>' },
    bang: { vb: [0, 0, 24, 24], g: '<path d="M12,3 L22,20 H2 z" fill="#FFF7E6" stroke="#0E1730" stroke-width="2" stroke-linejoin="round"/><path d="M12,9 V14" stroke="#E5484D" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="17" r="1.6" fill="#E5484D"/>' },
    moon: { vb: [0, 0, 40, 40], g: '<path d="M26,5 A16,16 0 1 0 35,27 A13,13 0 0 1 26,5 z" fill="#FFC94A" stroke="#0E1730" stroke-width="2.5" stroke-linejoin="round"/>' },
    couple: { vb: [-10, -52, 240, 56], g: wagonAt(0) + '<path d="M100,-17 h18" stroke="#FFC94A" stroke-width="7" stroke-linecap="round"/>' + wagonAt(120) },
    uncouple: { vb: [-10, -52, 250, 56], g: wagonAt(0) + '<path d="M106,-30 l14,24 M120,-30 l-14,24" stroke="#E5484D" stroke-width="6" stroke-linecap="round"/>' + wagonAt(132) },
    link: { vb: [0, 0, 24, 24], g: '<path d="M9,15 L15,9 M7,11 L5,13 A3.5,3.5 0 0 0 11,19 L13,17 M17,13 L19,11 A3.5,3.5 0 0 0 13,5 L11,7" fill="none" stroke="#0E1730" stroke-width="2.6" stroke-linecap="round"/>' },
    unlink: { vb: [0, 0, 24, 24], g: '<path d="M7,11 L5,13 A3.5,3.5 0 0 0 11,19 L13,17 M17,13 L19,11 A3.5,3.5 0 0 0 13,5 L11,7" fill="none" stroke="#0E1730" stroke-width="2.6" stroke-linecap="round"/><path d="M4,4 L20,20" stroke="#E5484D" stroke-width="3" stroke-linecap="round"/>' }
  };
  ICONS.load_banana = { vb: ICONS.load.vb, g: ICONS.load.g.replace(/<circle cx="45"[^>]*\/><ellipse[^>]*\/>/, '<g transform="translate(45 -90) scale(.9)"><path d="M-16,-6 Q-4,18 18,4 Q22,0 20,-6 Q8,6 -10,-12 z" fill="#FFD93B" stroke="#A8801A" stroke-width="2" stroke-linejoin="round"/></g>') };
  function loadName(c) { return c === 'banana' ? 'load_banana' : 'load'; }
  function ico(name, h) {
    var d = ICONS[name], w = Math.round(h * d.vb[2] / d.vb[3] * 10) / 10;
    return '<svg aria-hidden="true" viewBox="' + d.vb.join(' ') + '" width="' + w + '" height="' + h + '" style="display:block;flex:none">' + d.g + '</svg>';
  }
  function clockIco(hour, size) {
    var a = (hour % 12) / 12 * 2 * Math.PI, x = (11 * Math.sin(a)).toFixed(1), y = (-11 * Math.cos(a)).toFixed(1);
    return '<svg aria-hidden="true" viewBox="-26 -26 52 52" width="' + size + '" height="' + size + '" style="display:block;flex:none"><circle cx="0" cy="0" r="22" fill="#FFF7E6" stroke="#0E1730" stroke-width="3"/><path d="M0,0 L0,-15.8" stroke="#0E1730" stroke-width="3" stroke-linecap="round"/><path d="M0,0 L' + x + ',' + y + '" stroke="#E5484D" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="0" r="2.5" fill="#0E1730"/></svg>';
  }
  function dot(letter, size) {
    return '<span class="pl-dot" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.55) + 'px">' + letter + '</span>';
  }
  /* Fracht-Pfeil-Wagen: dir 'down' = Laden (Fracht -> Wagen), 'up' = Abliefern (Wagen -> Fracht, umgekehrt).
     cargos: Liste von Fracht-Namen (1..2). Der Wagen ist immer derselbe wie im Laden-Icon. */
  function cargoG(c, x, y) {
    var d = ICONS[ICONS[c] ? c : 'orange'], cx = d.vb[0] + d.vb[2] / 2, cy = d.vb[1] + d.vb[3] / 2, sc = 40 / Math.max(d.vb[2], d.vb[3]);
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc.toFixed(3) + ') translate(' + (-cx) + ' ' + (-cy) + ')">' + d.g + '</g>';
  }
  function moveIco(cargos, dir, h) {
    var xs = cargos.length > 1 ? [26, 64] : [45], g = '', i;
    for (i = 0; i < xs.length; i++) {
      var c = cargos[i] || cargos[0];
      g += cargoG(c, xs[i], -90);
      g += dir === 'up' ? '<path d="M' + xs[i] + ',-50 v-17 M' + (xs[i] - 9) + ',-58 l9,-9 l9,9" fill="none" stroke="#0E1730" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
                        : '<path d="M' + xs[i] + ',-68 v17 M' + (xs[i] - 9) + ',-59 l9,9 l9,-9" fill="none" stroke="#0E1730" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    var vb = [-10, -116, 110, 120], w = Math.round(h * vb[2] / vb[3] * 10) / 10;
    return '<svg aria-hidden="true" viewBox="' + vb.join(' ') + '" width="' + w + '" height="' + h + '" style="display:block;flex:none" class="mv">' + g + WAGON_G + '</svg>';
  }
  /* Saft machen: tatsächliche Zutaten -> Pfeil -> tatsächliches Ergebnis */
  var JW = { orange: [32, 1], banana: [38, 0.92], juice: [22, 0.58], bananajuice: [22, 0.58] };
  function glyphJ(c, x) {
    var d = ICONS[ICONS[c] ? c : 'orange'], t = JW[c] || JW.orange, cx = d.vb[0] + d.vb[2] / 2, cy = d.vb[1] + d.vb[3] / 2;
    return '<g transform="translate(' + x + ' 0) scale(' + t[1] + ') translate(' + (-cx) + ' ' + (-cy) + ')">' + d.g + '</g>';
  }
  function juiceIco(from, to, h, maxW) {
    var g = '', x = 0, i, t;
    from = from.slice(0, 2); to = to.slice(0, 2);
    for (i = 0; i < from.length; i++) { t = (JW[from[i]] || JW.orange)[0]; g += glyphJ(from[i], x + t / 2); x += t + 2; }
    x += 2;
    g += '<path d="M' + x + ',0 h20 M' + (x + 12) + ',-8 l9,8 l-9,8" fill="none" stroke="#0E1730" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'; x += 30;
    for (i = 0; i < to.length; i++) { t = (JW[to[i]] || JW.orange)[0]; g += glyphJ(to[i], x + t / 2); x += t + 2; }
    x -= 2;
    if (maxW && h * x / 44 > maxW) h = Math.max(14, Math.floor(maxW * 44 / x));
    var w = Math.round(h * x / 44 * 10) / 10;
    return '<svg aria-hidden="true" viewBox="0 -22 ' + x + ' 44" width="' + w + '" height="' + h + '" style="display:block;flex:none" class="jc">' + g + '</svg>';
  }
  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }
  function juiceParts(L) {
    try {
      var r = root.Sim.run(L, S.plan.concat([{ type: 'juice' }]), { tolerant: true }), ev = null;
      r.events.forEach(function (e) { if (e.type === 'juice' && e.planIndex === S.plan.length) ev = e; });
      if (ev) return { from: uniq(ev.fromCargo), to: uniq(ev.toCargo) };
    } catch (e) {}
    return null;
  }
  function cargoIco(c, h) { return ico(ICONS[c] ? c : 'orange', h); }
  function locoName(level) { return level.loco === 'diesel' ? 'diesel' : 'steam'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  /* ---------- css ---------- */
  var CSS = [
    '.plr{position:absolute;left:0;top:0;width:1280px;height:800px;overflow:hidden;background:' + NIGHT + ';color:' + INK + ';font-family:"Baloo 2","Trebuchet MS",system-ui,sans-serif;font-weight:700;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.plr *{box-sizing:border-box}',
    '.plr button{font-family:inherit;color:' + INK + ';cursor:pointer;padding:0;margin:0}',
    '.plr button:focus-visible{outline:3px solid #fff;outline-offset:2px}',
    '.plr .pl-panel{position:absolute;background:' + PAPER + ';border:4px solid ' + INK + ';border-radius:24px}',
    '.plr .pl-h{font-size:24px;font-weight:800;line-height:1.1;margin:0}',
    '.plr .pl-dot{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:' + LANT + ';border:3px solid ' + INK + ';font-weight:800;color:' + INK + ';flex:none;line-height:1}',
    '.plr .pl-chip{font-weight:800;background:' + LANT + ';border:2px solid ' + INK + ';border-radius:9px;padding:0 7px;white-space:nowrap}',
    '.plr .pl-row{display:flex;align-items:center;gap:8px;background:#fff;border:3px solid ' + INK + ';border-radius:16px;padding:6px 10px;flex:none}',
    '.plr .pl-row .pl-t{display:inline-flex;align-items:center;gap:6px;font-size:22px;font-weight:800;white-space:nowrap}',
    '.plr .pl-map{position:absolute;left:24px;top:24px;width:836px;height:446px;border:4px solid ' + INK + ';border-radius:24px;overflow:hidden;background:#1F3257}',
    '.plr .pl-map svg.pl-svg{position:absolute;left:0;top:0;display:block}',
    '.plr .pl-menu{position:absolute;left:10px;top:8px;height:52px;padding:0 14px 0 8px;display:flex;align-items:center;gap:6px;background:#FFE9A8;border:3px solid ' + INK + ';border-radius:16px;box-shadow:0 4px 0 ' + INK + ';font-size:20px;font-weight:800}',
    '.plr .pl-title{position:absolute;left:134px;top:10px;height:48px;padding:0 16px;display:flex;align-items:center;gap:12px;background:rgba(14,23,48,.82);border-radius:999px;color:' + PAPER + ';font-size:22px;font-weight:800;white-space:nowrap}',
    '.plr .pl-stars{display:flex;gap:2px}',
    '.plr .pl-strip>*{position:absolute}',
    '.plr .pl-axl{height:24px;width:40px;text-align:center;font-size:20px;font-weight:800;line-height:24px;background:' + PAPER + ';border-radius:8px;z-index:2}',
    '.plr .pl-tick{width:3px;height:6px;background:' + INK + ';margin-left:-1px}',
    '.plr .pl-flag{height:34px;display:flex;align-items:center;gap:4px;padding:0 6px;background:#FFE1DD;border:3px solid ' + INK + ';border-radius:12px;font-size:17px;font-weight:800;white-space:nowrap;z-index:3}',
    '.plr .pl-fline{width:4px;background:' + SIG + ';opacity:.6;z-index:1;border-radius:2px}',
    '.plr .pl-night{background:repeating-linear-gradient(135deg,#16233F 0 9px,#243962 9px 18px);border-radius:0 14px 14px 0;z-index:0}',
    '.plr .pl-lane{clip-path:inset(-24px 0 -8px 0);z-index:1}',
    '.plr .pl-card{position:absolute;top:0;height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fff;border:3px solid ' + INK + ';border-radius:14px;line-height:1.1;font-size:19px;font-weight:800;white-space:nowrap;padding:0 2px}',
    '.plr .pl-card small{font-size:17px;font-weight:700;display:block}',
    '.plr .pl-card .l1{display:flex;align-items:center;gap:6px}',
    '.plr .pl-card.t-load{background:#DFF3E4}.plr .pl-card.t-juice{background:#FFE3C2}',
    '.plr .pl-card.pend{background:#FFE9A8;border:4px dashed ' + INK + ';animation:pl-pulse 1.6s ease-in-out infinite;font-size:21px;z-index:2}',
    '.plr .pl-card.night{background:repeating-linear-gradient(45deg,#FFC9C4 0 9px,#fff 9px 18px);border-color:' + SIG + '}',
    '.plr .pl-card.fail{background:#FFD6D2;border-color:' + SIG + ';border-width:4px;box-shadow:0 0 0 3px #fff,0 0 0 6px ' + SIG + ';z-index:3}',
    '.plr .pl-mk{position:absolute;top:11px;width:40px;height:40px;border-radius:50%;background:' + GREEN + ';border:3px solid ' + INK + ';display:flex;align-items:center;justify-content:center;z-index:4}',
    '.plr .pl-mk.cp{background:' + LANT + '}',
    '.plr .pl-mk.dl{top:0;width:46px;height:62px;border-radius:14px;background:#BFEBCB;box-shadow:0 0 0 3px #fff}',
    '.plr .pl-mk.dl.fail{background:#FFD6D2;box-shadow:0 0 0 3px #fff,0 0 0 6px ' + SIG + '}',
    '.plr .pl-mk.dl .pl-ok{position:absolute;right:-9px;bottom:-9px;width:24px;height:24px;border-radius:50%;background:' + GREEN + ';border:3px solid ' + INK + ';display:flex;align-items:center;justify-content:center}',
    '.plr .pl-mk.fail{background:' + SIG + ';border-color:' + INK + ';box-shadow:0 0 0 3px #fff,0 0 0 6px ' + SIG + '}',
    '.plr .pl-ghost{position:absolute;top:0;height:62px;display:flex;align-items:center;justify-content:center;gap:6px;border:3px dashed #8A93AE;border-radius:14px;color:#6B7490;font-size:18px;font-weight:800;white-space:nowrap}',
    '.plr .pl-x{position:absolute;top:-14px;width:48px;height:48px;background:none;border:0;z-index:6;display:flex;align-items:flex-start;justify-content:flex-end;padding:2px}',
    '.plr .pl-x i{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#fff;border:3px solid ' + INK + ';font-style:normal;box-shadow:0 2px 0 ' + INK + '}',
    '.plr .pl-badge{position:absolute;left:-8px;top:-10px;width:26px;height:26px;border-radius:50%;background:' + SIG + ';border:3px solid ' + INK + ';z-index:5;display:flex;align-items:center;justify-content:center}',
    '.plr .pl-pal{display:flex;gap:5px;align-items:flex-start;width:' + STRIP_W + 'px}',
    '.plr .pl-b{display:flex;align-items:center;gap:7px;height:64px;padding:0 10px;border:3px solid ' + INK + ';border-radius:14px;box-shadow:0 4px 0 ' + INK + ';font-size:19px;font-weight:800;white-space:nowrap;background:#fff;flex:none}',
    '.plr .pl-b:active{transform:translateY(3px);box-shadow:0 1px 0 ' + INK + '}',
    '.plr .pl-pal.d1 .pl-b{font-size:18px;padding:0 8px;gap:5px}.plr .pl-pal.d1 .pl-b .w{display:none}.plr .pl-pal.d1 svg.mv{height:52px;width:auto}.plr .pl-pal.d1 svg.lc{height:36px;width:auto}.plr .pl-pal.d1 svg.jc{height:40px;width:auto}',
    '.plr .pl-pal.d2 .pl-b{font-size:17px;padding:0 6px;gap:4px}.plr .pl-pal.d2 .pl-b .w{display:none}.plr .pl-pal.d2 svg.mv{height:46px;width:auto}.plr .pl-pal.d2 svg.lc{height:30px;width:auto}.plr .pl-pal.d2 svg.jc{height:34px;width:auto}',
    '.plr .pl-pal.d3{gap:4px}.plr .pl-pal.d3 .pl-b{font-size:15px;padding:0 4px;gap:3px}.plr .pl-pal.d3 .pl-b .w{display:none}.plr .pl-pal.d3 svg.mv{height:36px;width:auto}.plr .pl-pal.d3 svg.lc{height:24px;width:auto}.plr .pl-pal.d3 svg.jc{height:26px;width:auto}',
    '.plr .pl-b.drive{background:#FFE9A8}.plr .pl-b.load,.plr .pl-b.deliver{background:#DFF3E4}.plr .pl-b.juice{background:#FFE3C2}.plr .pl-b.cpl{background:#E8E4FF}',
    '.plr .pl-q{display:flex;align-items:center;gap:14px;width:' + STRIP_W + 'px;height:64px;padding:0 4px}',
    '.plr .pl-qt{display:flex;align-items:center;gap:10px;font-size:24px;font-weight:800;line-height:1;flex:none}',
    '.plr .pl-qt small{display:block;font-size:17px;font-weight:700;margin-top:3px}',
    '.plr .pl-sum{font-size:38px;font-weight:800;background:#FFE9A8;border:4px dashed ' + INK + ';border-radius:14px;padding:0 16px;height:56px;line-height:48px;white-space:nowrap;flex:none}',
    '.plr .pl-ans{display:flex;gap:12px;margin-left:auto}',
    '.plr .pl-a{width:112px;height:56px;border:4px solid ' + INK + ';border-radius:16px;background:#fff;box-shadow:0 5px 0 ' + INK + ';font-size:34px;font-weight:800;line-height:1}',
    '.plr .pl-a:active{transform:translateY(3px);box-shadow:0 2px 0 ' + INK + '}',
    '.plr .pl-a.bad,.plr .pl-b.bad{background:#FFD6D2;animation:pl-wob .45s}',
    '.plr .pl-a.good{background:' + GREEN + ';color:' + PAPER + '}',
    '.plr .pl-clear{height:44px;padding:0 12px 0 8px;display:flex;align-items:center;gap:4px;background:#fff;border:3px solid ' + INK + ';border-radius:14px;box-shadow:0 3px 0 ' + INK + ';font-size:18px;font-weight:800;white-space:nowrap;flex:none}',
    '.plr .pl-fail{display:flex;align-items:center;gap:8px;height:42px;padding:0 14px 0 8px;background:' + SIG + ';color:' + PAPER + ';border:3px solid ' + INK + ';border-radius:14px;font-size:19px;font-weight:800;white-space:nowrap;overflow:hidden;min-width:0}',
    '.plr .pl-fail .pl-bang{width:30px;height:30px;border-radius:50%;background:' + PAPER + ';display:flex;align-items:center;justify-content:center;flex:none}',
    '.plr .pl-play{width:116px;height:116px;border-radius:50%;background:' + GREEN + ';border:5px solid ' + INK + ';box-shadow:0 7px 0 ' + INK + ';display:flex;align-items:center;justify-content:center;padding:0 0 0 6px}',
    '.plr .pl-play:active{transform:translateY(5px);box-shadow:0 2px 0 ' + INK + '}',
    '.plr .pl-loco{transition:transform .7s cubic-bezier(.3,.7,.3,1)}',
    '.plr .pl-ringg{transition:transform .7s cubic-bezier(.3,.7,.3,1)}',
    '.plr .pl-ring{animation:pl-ring 1.8s ease-in-out infinite}',
    '.plr .pl-glowE{animation:pl-glow 2.4s ease-in-out infinite}',
    '.plr .pl-eg{opacity:0;transition:opacity .4s}.plr .pl-eg.on{opacity:.8}',
    '.plr .pl-cf{position:absolute;width:10px;height:14px;border-radius:3px;pointer-events:none;z-index:20;animation:pl-cf .9s ease-out forwards}',
    '.plr .pl-pop{animation:pl-pop .5s ease-out}',
    '@keyframes pl-pulse{50%{background-color:#FFD466}}',
    '@keyframes pl-wob{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px) rotate(-3deg)}40%{transform:translateX(9px) rotate(3deg)}60%{transform:translateX(-6px)}80%{transform:translateX(6px)}}',
    '@keyframes pl-pop{0%{transform:scale(.85)}55%{transform:scale(1.1)}100%{transform:scale(1)}}',
    '@keyframes pl-cf{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--r))}}',
    '@keyframes pl-ring{50%{opacity:.45}}',
    '@keyframes pl-glow{50%{opacity:.28}}',
    '@media (prefers-reduced-motion:reduce){.plr .pl-card.pend,.plr .pl-ring,.plr .pl-glowE,.plr .pl-pop{animation:none}.plr .pl-a.bad{animation:none;border-color:' + SIG + '}.plr .pl-loco,.plr .pl-ringg,.plr .pl-eg{transition:none}}'
  ].join('\n');

  /* ---------- map data ---------- */
  var POS = { A: [100, 262], B: [650, 118], C: [305, 152], D: [738, 292], E: [425, 250] };
  var CTRL = { 'A-C': [165, 162], 'B-C': [480, 92], 'B-D': [726, 185], 'C-E': [320, 238], 'D-E': [590, 200], 'A-E': [262, 212] };
  var NAMEOFF = { A: [0, 50], B: [0, 50], C: [0, -50], D: [-6, 50], E: [16, 52] };
  var LOCOOFF = { A: [-10, -62], B: [0, -62], C: [98, -52], D: [46, -44], E: [0, -62] };
  function ekey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  function seeded(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  function edgeGeom(e) {
    var a = POS[e[0]], b = POS[e[1]], c = CTRL[ekey(e[0], e[1])] || [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 30];
    var pts = [], cum = [0], N = 90, i, u;
    for (i = 0; i <= N; i++) {
      u = i / N;
      var x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0];
      var y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1];
      pts.push([x, y]);
      if (i) cum.push(cum[i - 1] + Math.sqrt(Math.pow(x - pts[i - 1][0], 2) + Math.pow(y - pts[i - 1][1], 2)));
    }
    var total = cum[N];
    function at(d) {
      d = Math.max(0, Math.min(total, d));
      var lo = 0, hi = N;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
      var f = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1), p = pts[lo], q = pts[hi];
      var tx = q[0] - p[0], ty = q[1] - p[1], l = Math.sqrt(tx * tx + ty * ty) || 1;
      return { x: p[0] + tx * f, y: p[1] + ty * f, nx: -ty / l, ny: tx / l };
    }
    return { pts: pts, total: total, at: at, d: 'M' + a[0] + ',' + a[1] + ' Q' + c[0] + ',' + c[1] + ' ' + b[0] + ',' + b[1] };
  }
  /* Kurswinkel (rad, fortlaufend entwickelt) entlang des Gleises a->b auf der Planungskarte, n+1 Stützpunkte; null wenn unbekannt. Der 3D-Film fährt dieselben Kurven. */
  function legHeading(a, b, n) {
    if (!POS[a] || !POS[b]) return null;
    var g = edgeGeom([a, b]), out = [], i, prev = 0;
    for (i = 0; i <= n; i++) {
      var p = g.at(g.total * i / n), h = Math.atan2(-p.nx, p.ny);
      if (i) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
      out.push(h); prev = h;
    }
    return out;
  }
  function offPath(geo, off) {
    var s = '', n = 45;
    for (var i = 0; i <= n; i++) {
      var g = geo.at(geo.total * i / n);
      s += (i ? 'L' : 'M') + (g.x + g.nx * off).toFixed(1) + ',' + (g.y + g.ny * off).toFixed(1);
    }
    return s;
  }
  function crate(x, y, cargo) {
    var top;
    if (cargo === 'banana') {
      var bn = function (dx, dy, r) { return '<g transform="translate(' + dx + ' ' + dy + ') rotate(' + r + ')"><path d="M-14,-3 Q-4,14 14,2 Q17,-1 15,-5 Q4,5 -9,-9 z" fill="#FFD93B" stroke="#8A6A10" stroke-width="2" stroke-linejoin="round"/><path d="M-10,-9 l-3,-6" stroke="#6B5A1E" stroke-width="3.5" stroke-linecap="round"/></g>'; };
      top = bn(-4, -16, -8) + bn(6, -22, 12) + bn(-6, -26, -22) + bn(8, -14, 4);
    } else {
      top = '<circle cx="-11" cy="-17" r="8" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><circle cx="6" cy="-18" r="8" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><circle cx="-2" cy="-24" r="8" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="2" cy="-31" rx="4" ry="2" fill="#5FB35A"/>';
    }
    return '<g transform="translate(' + x + ' ' + y + ')"><rect x="-21" y="-14" width="42" height="28" rx="3" fill="' + (cargo === 'banana' ? '#E6C25A' : '#C98B4B') + '" stroke="#0E1730" stroke-width="3"/><path d="M-7,-14 V14 M7,-14 V14" stroke="#0E1730" stroke-width="2" opacity=".4"/>' + top + '</g>';
  }
  var WAITOFF = { A: [64, -52], B: [-120, -50], C: [62, -62], D: [-110, 30], E: [70, -40] };
  function waitingWagon(x, y, cargo) {
    var cg = cargo && ICONS[cargo] ? '<g transform="translate(46 -40) scale(.9)">' + ICONS[cargo].g + '</g>' : '';
    return '<g transform="translate(' + x + ' ' + y + ') scale(.5)"><ellipse cx="45" cy="0" rx="62" ry="8" fill="#0B1428" opacity=".5"/>' + WAGON_G + cg + '</g>';
  }
  function house(x, y, s, flag) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-26" y="-18" width="52" height="38" rx="3" fill="#FFF1CF" stroke="#0E1730" stroke-width="3.5"/><path d="M-32,-16 L0,-44 L32,-16 z" fill="#C8553D" stroke="#0E1730" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<rect x="-7" y="-2" width="14" height="22" rx="2" fill="#8A5A34" stroke="#0E1730" stroke-width="2.5"/><rect x="-22" y="-10" width="11" height="11" fill="#FFD76A" stroke="#0E1730" stroke-width="2.5"/><rect x="11" y="-10" width="11" height="11" fill="#FFD76A" stroke="#0E1730" stroke-width="2.5"/>' +
      (flag ? '<path d="M34,20 V-34" stroke="#0E1730" stroke-width="3.5" stroke-linecap="round"/><path d="M36,-33 h22 l-6,8 l6,8 h-22 z" fill="#E5484D" stroke="#0E1730" stroke-width="2.5" stroke-linejoin="round"/>' : '') + '</g>';
  }
  function tree(x, y, s) {
    return '<g transform="translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + s.toFixed(2) + ')"><rect x="-3" y="-2" width="6" height="12" fill="#6B4A2E"/><path d="M-15,2 L0,-24 L15,2 z" fill="#2B7A62"/><path d="M-11,-14 L0,-36 L11,-14 z" fill="#348F73"/></g>';
  }
  function namePill(cx, cy, name) {
    var w = Math.max(70, name.length * 13 + 26);
    return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="' + (-w / 2) + '" y="-15" width="' + w + '" height="30" rx="15" fill="#FFF7E6" stroke="#0E1730" stroke-width="3"/><text x="0" y="7.5" text-anchor="middle" font-size="21" font-weight="800" fill="#0E1730" textLength="' + (w - 26) + '" lengthAdjust="spacingAndGlyphs">' + esc(name) + '</text></g>';
  }
  function factory() {
    var s = '<g>', i;
    s += '<ellipse class="pl-glowE" cx="10" cy="112" rx="215" ry="108" fill="#FFC94A" opacity=".16"/>';
    s += '<ellipse cx="0" cy="190" rx="205" ry="14" fill="#0B1428" opacity=".5"/>';
    s += '<rect x="-150" y="34" width="26" height="70" fill="#8A3F33" stroke="#0E1730" stroke-width="3.5"/><rect x="-154" y="30" width="34" height="10" rx="3" fill="#0E1730"/>';
    s += '<rect x="-150" y="95" width="222" height="92" rx="4" fill="#FFF1CF" stroke="#0E1730" stroke-width="4"/>';
    for (i = 0; i < 4; i++) {
      var x0 = -148 + i * 55;
      s += '<path d="M' + x0 + ',95 L' + (x0 + 55) + ',95 L' + x0 + ',64 z" fill="#4FD1B5" stroke="#0E1730" stroke-width="3.5" stroke-linejoin="round"/>';
    }
    s += '<rect x="-148" y="160" width="218" height="25" fill="#FF8A3D"/>';
    for (i = 0; i < 6; i++) s += '<rect x="' + (-140 + i * 36) + '" y="163" width="22" height="18" rx="2" fill="#FFD76A" stroke="#0E1730" stroke-width="2"/>';
    s += '<rect x="-140" y="104" width="206" height="48" rx="14" fill="#FF8A3D" stroke="#0E1730" stroke-width="4"/>';
    s += '<text x="-37" y="141" text-anchor="middle" font-size="40" font-weight="800" fill="#FFF7E6" stroke="#0E1730" stroke-width="6" paint-order="stroke" stroke-linejoin="round" textLength="180" lengthAdjust="spacingAndGlyphs">Saftfabrik</text>';
    s += '<g transform="translate(-94 58)"><circle r="40" fill="#FF8A3D" stroke="#0E1730" stroke-width="4"/><path d="M-24,-14 A30,30 0 0 1 -6,-30" stroke="#FFB070" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse cx="14" cy="-40" rx="18" ry="8" transform="rotate(-20 14 -40)" fill="#5FB35A" stroke="#0E1730" stroke-width="3"/></g>';
    s += '<g transform="translate(130 0)"><path d="M-15,30 H15 V44 L16,50 Q16,62 36,76 Q40,82 40,92 V178 Q40,187 31,187 H-31 Q-40,187 -40,178 V92 Q-40,82 -36,76 Q-16,62 -16,50 L-15,44 z" fill="#FFB020" stroke="#0E1730" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="-18" y="18" width="36" height="16" rx="5" fill="#4FD1B5" stroke="#0E1730" stroke-width="4"/>' +
      '<rect x="-30" y="108" width="60" height="50" rx="6" fill="#FFF7E6" stroke="#0E1730" stroke-width="3"/><circle cx="0" cy="133" r="15" fill="#FF8A3D" stroke="#B4541A" stroke-width="2"/><ellipse cx="6" cy="119" rx="7" ry="3.5" fill="#5FB35A"/>' +
      '<path d="M-31,88 V176" stroke="#FFE08A" stroke-width="6" stroke-linecap="round" opacity=".8"/></g>';
    var sp = [[-30, 80], [-130, 120], [60, 62], [185, 70], [200, 150]];
    for (i = 0; i < sp.length; i++) s += '<path transform="translate(' + sp[i][0] + ' ' + sp[i][1] + ')" d="M0,-9 L2.5,-2.5 L9,0 L2.5,2.5 L0,9 L-2.5,2.5 L-9,0 L-2.5,-2.5 z" fill="#FFF7E6" opacity=".9"/>';
    return s + '</g>';
  }

  function buildMap(level) {
    var rnd = seeded(7), s = '', i, k;
    var geos = [], keys = Object.keys(level.cities);
    level.edges.forEach(function (e) { if (POS[e[0]] && POS[e[1]]) geos.push({ e: e, g: edgeGeom(e) }); });
    s += '<ellipse cx="760" cy="400" rx="150" ry="60" fill="#1B2D52"/><ellipse cx="60" cy="420" rx="140" ry="50" fill="#1B2D52"/>';
    s += '<g transform="translate(770 22) scale(1.1)">' + ICONS.moon.g + '</g>';
    for (i = 0; i < 14; i++) s += '<circle cx="' + (500 + rnd() * 250).toFixed(0) + '" cy="' + (14 + rnd() * 50).toFixed(0) + '" r="' + (1 + rnd() * 1.6).toFixed(1) + '" fill="#FFF7E6" opacity=".55"/>';
    var avoid = [];
    geos.forEach(function (g) { for (var j = 0; j < g.g.pts.length; j += 3) avoid.push([g.g.pts[j][0], g.g.pts[j][1], 34]); });
    keys.forEach(function (c) { var p = POS[c]; if (p) avoid.push([p[0], p[1], 80]); });
    avoid.push([425, 340, 215], [100, 340, 80], [738, 340, 70]);
    var n = 0, tries = 0, tr = '';
    while (n < 28 && tries < 900) {
      tries++;
      var x = 24 + rnd() * 790, y = 70 + rnd() * 360, ok = true;
      for (k = 0; k < avoid.length; k++) {
        var dx = avoid[k][0] - x, dy = avoid[k][1] - y;
        if (dx * dx + dy * dy < avoid[k][2] * avoid[k][2]) { ok = false; break; }
      }
      if (ok) { avoid.push([x, y, 38]); tr += tree(x, y, 0.7 + rnd() * 0.6); n++; }
    }
    s += tr;
    geos.forEach(function (o) {
      var g = o.g, ek = ekey(o.e[0], o.e[1]);
      s += '<path class="pl-eg" data-e="' + ek + '" d="' + g.d + '" fill="none" stroke="#FFC94A" stroke-width="32" stroke-linecap="round"/>';
      s += '<path d="' + g.d + '" fill="none" stroke="#12203C" stroke-width="22" stroke-linecap="round"/>';
      var sl = '';
      for (var d = 4; d < g.total; d += 11) { var p = g.at(d); sl += 'M' + (p.x - p.nx * 8.5).toFixed(1) + ',' + (p.y - p.ny * 8.5).toFixed(1) + 'L' + (p.x + p.nx * 8.5).toFixed(1) + ',' + (p.y + p.ny * 8.5).toFixed(1); }
      s += '<path d="' + sl + '" stroke="#8A6B45" stroke-width="4" stroke-linecap="round" fill="none"/>';
      s += '<path d="' + offPath(g, -5.5) + '" stroke="#D9D6CC" stroke-width="2.6" fill="none"/><path d="' + offPath(g, 5.5) + '" stroke="#D9D6CC" stroke-width="2.6" fill="none"/>';
    });
    geos.forEach(function (o) {
      var g = o.g, n2 = o.e[2];
      for (var j = 0; j < n2; j++) {
        var p = g.at(g.total * (j + 1) / (n2 + 1)), sgn = p.ny > 0 ? -1 : 1;
        if (Math.abs(p.ny) < 0.15) sgn = p.nx > 0 ? -1 : 1;
        var lx = p.x + p.nx * sgn * 28, ly = p.y + p.ny * sgn * 28;
        s += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="15" fill="#FFC94A" opacity=".2"/><circle cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="7" fill="#FFD76A" stroke="#0E1730" stroke-width="2.5"/>';
      }
    });
    var F = POS[level.factory || 'E'] || POS.E;
    s += '<path d="M' + F[0] + ',' + (F[1] + 30) + ' V' + (F[1] + 82) + '" stroke="#FFC94A" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/><g transform="translate(' + (F[0] - 22) + ' ' + (F[1] + 62) + ') scale(.5)">' + factory() + '</g>';
    Object.keys(level.sources || {}).forEach(function (c) { var p = POS[c]; if (!p) return; var cg = level.sources[c]; var so = { B: [88, -44], D: [-104, 70] }[c]; if (so) s += '<g transform="translate(' + (p[0] + so[0]) + ' ' + (p[1] + so[1]) + ') scale(.8)">' + crate(-22, 0, cg) + crate(24, 0, cg) + crate(1, -28, cg) + '</g>'; else s += crate(p[0] - 22, p[1] + 122, cg) + crate(p[0] + 24, p[1] + 122, cg) + crate(p[0] + 1, p[1] + 94, cg); });
    var cnt = {}; level.wagons.forEach(function (w) { var p = POS[w.at]; if (!p) return; var o = WAITOFF[w.at] || [40, -60], n = cnt[w.at] = (cnt[w.at] || 0) + 1; s += waitingWagon(p[0] + o[0] + 54 * (n - 1), p[1] + o[1], w.cargo); });
    level.orders.forEach(function (o) {
      var p = POS[o.to]; if (!p || o.to === level.factory) return;
      if (o.to === 'C') s += house(p[0] - 80, p[1] - 56, 1, true);
      else if (o.to === 'D') s += house(p[0] + 4, p[1] + 78, 1, true);
    });
    s += house(POS.B[0] + 70, POS.B[1] + 10, 0.85, false);
    geos.forEach(function (o) {
      var m = o.g.at(o.g.total / 2);
      s += '<g transform="translate(' + m.x.toFixed(1) + ' ' + m.y.toFixed(1) + ')"><rect x="-37" y="-18" width="74" height="36" rx="13" fill="#0E1730"/><rect x="-33" y="-14" width="66" height="28" rx="10" fill="#FFC94A"/><text x="0" y="7.5" text-anchor="middle" font-size="22" font-weight="800" fill="#0E1730" textLength="52" lengthAdjust="spacingAndGlyphs">' + o.e[2] + ' Std</text></g>';
    });
    keys.forEach(function (c) {
      var p = POS[c]; if (!p) return;
      s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="40" fill="#FFC94A" opacity=".16"/>';
      s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="31" fill="#FFC94A" stroke="#0E1730" stroke-width="5"/>';
      s += '<text x="' + p[0] + '" y="' + (p[1] + 14) + '" text-anchor="middle" font-size="40" font-weight="800" fill="#0E1730">' + c + '</text>';
      var o = NAMEOFF[c] || [0, 50];
      s += namePill(p[0] + o[0], p[1] + o[1], level.cities[c]);
    });
    var st = POS[level.start], lo = LOCOOFF[level.start] || [0, -62];
    s += '<g class="pl-ringg" id="pl-ring" style="transform:translate(' + st[0] + 'px,' + st[1] + 'px)"><circle class="pl-ring" r="42" fill="none" stroke="#FFF7E6" stroke-width="4" stroke-dasharray="10 8"/></g>';
    s += '<g class="pl-loco" id="pl-loco" style="transform:translate(' + (st[0] + lo[0]) + 'px,' + (st[1] + lo[1]) + 'px)"><ellipse cx="0" cy="16" rx="42" ry="6" fill="#0B1428" opacity=".5"/>' +
      '<rect x="-40" y="-22" width="80" height="38" rx="12" fill="#16233F" opacity=".9" stroke="#FFC94A" stroke-width="3"/>' +
      '<g transform="translate(-33 10) scale(.52)">' + ICONS[locoName(level)].g + '</g></g>';
    return s;
  }

  /* ---------- durations of the plan (tolerant of errors; the film shows errors) ---------- */
  function layout(level, plan) {
    var r = root.Sim.run(level, plan, { tolerant: true }), items = [];
    plan.forEach(function (c, i) {
      var cd = r.cards[i] || { t0: 0, t1: 0 }, it = { i: i, card: c, type: c.type, t0: cd.t0, t1: cd.t1, dur: cd.t1 - cd.t0, steps: [], cargos: [], n: 0, from: null, bad: null };
      r.fails.forEach(function (f) { if (f.planIndex === i && !it.bad && f.code !== 'late') it.bad = f.text; if (f.planIndex === i && f.code === 'late' && level.orders[f.order]) it.lateCargo = level.orders[f.order].cargo; });
      r.events.forEach(function (e) {
        if (e.planIndex !== i) return;
        if (e.type === 'drive') { it.from = e.from; it.steps.push({ a: e.t0, b: e.t1 - e.t0 }); }
        else if (e.type === 'load') { it.n++; it.cargo = e.cargo; it.steps.push({ a: e.t0, b: e.t1 - e.t0 }); }
        else if (e.type === 'juice') it.steps.push({ a: e.t0, b: e.t1 - e.t0 });
        else if (e.type === 'deliver') it.cargos.push(e.cargo);
        if (e.type === 'juice') it.juice = { from: uniq(e.fromCargo), to: uniq(e.toCargo) };
      });
      items.push(it);
    });
    return { items: items, t: r.endHour, loc: r.endCity };
  }

  /* ---------- module state ---------- */
  var S = { host: null, root: null, levelIdx: 0, level: null, plan: [], pending: null, failIndex: null, failText: null, stars: 0, token: 0 };
  var cssDone = false;
  function reduced() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function $(sel) { return S.root.querySelector(sel); }
  function copyPlan(p) { return p.map(function (c) { var o = { type: c.type }; if (c.to) o.to = c.to; return o; }); }

  function mount(container, host) {
    S.host = host || {};
    if (!cssDone) { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
    if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root);
    var r = document.createElement('div');
    r.className = 'plr'; r.style.display = 'none';
    r.innerHTML =
      '<div class="pl-map" id="pl-map"></div>' +
      '<div class="pl-panel" id="pl-orders" style="left:884px;top:24px;width:372px;height:206px;padding:12px 14px;display:flex;flex-direction:column;gap:6px"></div>' +
      '<div class="pl-panel" id="pl-costs" style="left:884px;top:244px;width:372px;height:226px;padding:12px 14px;display:flex;flex-direction:column;gap:4px"></div>' +
      '<div class="pl-panel" id="pl-bottom" style="left:24px;top:484px;width:1232px;height:302px;padding:12px 18px;display:flex;gap:12px">' +
        '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:150px;flex:none"><button type="button" class="pl-play" data-act="play" aria-label="Film ab!">' + ico('play', 56) + '</button><span style="font-size:22px;font-weight:800">Film ab!</span></div>' +
        '<div class="pl-strip" style="position:relative;flex:none;width:' + STRIP_W + 'px;height:270px" id="pl-strip"></div>' +
      '</div>';
    if (root.getComputedStyle && root.getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(r);
    S.root = r;
    r.addEventListener('click', onClick);
  }

  function show(levelIdx, opts) {
    opts = opts || {};
    S.token++;
    S.levelIdx = levelIdx; S.level = root.LEVELS[levelIdx];
    S.plan = copyPlan(opts.plan || []);
    S.pending = null;
    S.failIndex = (opts.failIndex === undefined ? null : opts.failIndex);
    S.failText = opts.failText || null; S.failCode = opts.failCode || null;
    S.stars = opts.stars || 0;
    S.root.style.display = 'block';
    buildStatic();
    refresh();
  }
  function hide() { S.token++; if (S.root) S.root.style.display = 'none'; }

  /* ---------- static panels ---------- */
  function buildStatic() {
    var L = S.level, i, h = '';
    var starsHtml = '';
    if (S.stars >= 1) { starsHtml = '<span class="pl-stars">'; for (i = 0; i < 3; i++) starsHtml += ico(i < S.stars ? 'star' : 'starOff', 30); starsHtml += '</span>'; }
    $('#pl-map').innerHTML =
      '<svg class="pl-svg" width="828" height="438" viewBox="0 0 836 446">' + buildMap(L) + '</svg>' +
      '<button type="button" class="pl-menu" data-act="menu" aria-label="Zur Levelauswahl">' + ico('backToLevels', 34) + '<span>Menü</span></button>' +
      '<div class="pl-title"><span>Level ' + L.id + ': ' + esc(L.title) + '</span>' + starsHtml + '</div>';
    var many = L.orders.length > 2, isz = many ? 32 : 44;
    h = '<div class="pl-h">Aufträge</div>';
    var four = L.orders.length > 3;
    if (four) h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">';
    L.orders.forEach(function (o) {
      if (four) h += '<div class="pl-row" style="padding:2px 6px;gap:4px">' + cargoIco(o.cargo, 28) + ico('arrow', 14) + dot(o.to, 28) + '<span class="pl-t" style="font-size:18px;gap:3px">' + clockIco(o.by, 24) + o.by + '</span></div>';
      else h += '<div class="pl-row" style="' + (many ? 'padding:2px 10px;' : '') + '">' + cargoIco(o.cargo, isz) + ico('arrow', many ? 16 : 24) + dot(o.to, isz) +
        '<span class="pl-t">' + clockIco(o.by, many ? 28 : 36) + 'bis ' + o.by + ' Uhr</span></div>';
    });
    if (four) h += '</div>';
    $('#pl-orders').innerHTML = h;
    var few = L.orders.length <= 2, po = $('#pl-orders'), pc = $('#pl-costs');
    po.style.height = (few ? 186 : 206) + 'px'; pc.style.top = (few ? 224 : 244) + 'px'; pc.style.height = (few ? 246 : 226) + 'px';
    function crow(icon, text, hrs) {
      return '<div style="display:flex;align-items:center;gap:12px;min-height:42px"><span style="width:62px;display:flex;justify-content:center;flex:none">' + icon + '</span><span style="font-size:21px;line-height:1.15">' + text + (hrs ? ' <b class="pl-chip">' + hrs + ' Std</b>' : '') + '</span></div>';
    }
    $('#pl-costs').innerHTML = '<div class="pl-h">So lange dauert es</div>' +
      crow(ico('load', 38), '1 Wagen laden:', L.loadHrs) +
      crow(ico('makejuice', 40), 'Saft machen:', L.juiceHrs) +
      crow(ico('wagon', 30), 'Platz: <b class="pl-chip">' + (L.maxWagons || 4) + ' Wagen</b>', 0) +
      crow('<svg aria-hidden="true" viewBox="0 0 60 40" width="50" height="34"><path d="M4,12 H56 M4,28 H56" stroke="#0E1730" stroke-width="4" stroke-linecap="round"/><path d="M12,6 V34 M26,6 V34 M40,6 V34 M52,6 V34" stroke="#8A6B45" stroke-width="5" stroke-linecap="round"/></svg>', 'Fahren: Zahl am Gleis', 0);
    var HZ = L.horizon, nx = X0 + HZ * PX;
    h = '<span style="left:' + (nx - 1) + 'px;top:96px;height:98px;border-left:3px dashed #8A93AE;z-index:0"></span>';
    for (i = 0; i <= HZ; i++) {
      h += '<span class="pl-axl" style="left:' + (X0 + i * PX - 20) + 'px;top:96px">' + i + '</span><span class="pl-tick" style="left:' + (X0 + i * PX) + 'px;top:120px"></span>';
    }
    h += '<span style="left:' + (X0 + HZ * PX + 24) + 'px;top:98px;font-size:17px;font-weight:800;color:' + INK + ';z-index:3;line-height:24px">Uhr</span>';
    L.orders.forEach(function (o) {
      var x = X0 + o.by * PX;
      h += '<div class="pl-flag" style="left:' + (x - 112) + 'px;top:62px;width:116px;justify-content:center;gap:3px">' + ico('flag', 22) + cargoIco(o.cargo, 24) + '<span>in ' + o.to + '</span></div>';
      h += '<span class="pl-fline" style="left:' + (x - 2) + 'px;top:96px;height:98px"></span>';
    });
    h += '<div id="pl-head" style="left:0;top:0;width:' + STRIP_W + 'px;height:62px;display:flex;align-items:center;gap:10px"></div>';
    h += '<div class="pl-lane" id="pl-lane" style="left:0;top:132px;width:' + STRIP_W + 'px;height:62px"></div>';
    h += '<div id="pl-fx" style="left:0;top:132px;width:' + STRIP_W + 'px;height:62px;pointer-events:none;z-index:10"></div>';
    h += '<div id="pl-pal" style="left:0;top:200px;width:' + STRIP_W + 'px;height:68px"></div>';
    $('#pl-strip').innerHTML = h;
  }

  /* ---------- dynamic ---------- */
  function xBtn(rightEdge) { var l = Math.max(0, Math.min(STRIP_W - 50, rightEdge - 34)); return '<button type="button" class="pl-x" style="left:' + l + 'px" data-act="undo" aria-label="Karte entfernen"><i>' + ico('undo', 16) + '</i></button>'; }
  function refresh() {
    var L = S.level, lay = layout(L, S.plan), items = lay.items, HZ = L.horizon, i;
    var last = items.length - 1, pend = S.pending;
    var nowT = pend && last >= 0 ? items[last].t0 : lay.t;
    var head = '';
    var tr = []; try { var rr = root.Sim.run(L, S.plan, { tolerant: true }); tr = (rr.state && rr.state.train) || []; } catch (e) {}
    /* Der Zug fährt nach rechts: Lok vorne (rechts), Wagen dahinter. Wagen 1 hängt direkt an der Lok. */
    var slots = Math.max(L.maxWagons || 4, tr.length), ts = '<div class="pl-train" style="flex:1;display:flex;align-items:flex-end;gap:3px;justify-content:center">';
    for (var k = slots - 1; k >= 0; k--) {
      var w = tr[k];
      ts += '<span style="position:relative;display:inline-block;opacity:' + (w ? 1 : 0.28) + '">' + ico('wagon', 40) +
        (w && w.cargo ? '<span style="position:absolute;left:0;right:0;top:-3px;text-align:center"><span style="display:inline-block">' + cargoIco(w.cargo, 32) + '</span></span>' : '') + '</span>';
    }
    ts += ico(locoName(L), 62);
    ts += '</div>';
    head += ts;
    if (S.failCode && root.Icons) head += '<div class="pl-fail" style="display:flex;align-items:center">' + root.Icons.fail(S.failCode, 40) + '</div>';
    head += '<span style="font-size:20px;white-space:nowrap">Jetzt ist es <b class="pl-chip">' + nowT + ' Uhr</b></span>';
    head += '<button type="button" class="pl-clear" data-act="clear">' + ico('trash', 28) + '<span>Alles löschen</span></button>';
    $('#pl-head').innerHTML = head;

    var h = '', mk = {}, it, lastRight = 0;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      var isPend = !!(pend && i === last), isFail = (S.failIndex !== null && S.failIndex === i) || !!it.bad, night = it.t1 > HZ;
      var x = X0 + it.t0 * PX, body = '', attrs = ' data-i="' + i + '" data-t="' + it.type + '"';
      var extra = (isFail ? '<span class="pl-badge">' + ico('x', 12) + '</span>' : '');
      if (it.dur === 0) {
        var kk = Math.round(it.t0 * 1000);
        mk[kk] = (mk[kk] || 0) + 1;
        var left = x - 23 + (mk[kk] - 1) * 50;
        if (it.type === 'deliver' && !it.bad) {
          var dc = it.cargos.length ? it.cargos : [it.lateCargo || (L.orders[0] && L.orders[0].cargo) || 'orange'];
          h += '<div class="pl-mk dl' + (isFail ? ' fail' : '') + '" style="left:' + left + 'px"' + attrs + '>' + moveIco(dc.slice(0, 2), 'up', 42) + '<i class="pl-ok">' + ico('checkw', 14) + '</i>' + extra + '</div>';
        } else {
          var ic = it.bad ? ico('bang', 24) : (it.type === 'couple' ? ico('link', 24) : (it.type === 'uncouple' ? ico('unlink', 24) : ico('x', 20)));
          h += '<div class="pl-mk cp' + (isFail ? ' fail' : '') + '" style="left:' + (left + 3) + 'px"' + attrs + '>' + ic + extra + '</div>';
        }
        lastRight = left + 46;
        continue;
      }
      var w = it.dur * PX - 4, sum = '', nL = 0, nR = 0, j2;
      for (j2 = i - 1; j2 >= 0 && items[j2].dur === 0 && items[j2].t0 === it.t0; j2--) nL++;
      for (j2 = i + 1; j2 < items.length && items[j2].dur === 0 && items[j2].t0 === it.t1; j2++) nR++;
      if (isPend) { var stp = it.steps[pend.step]; sum = stp.a + ' + ' + stp.b + ' = ?'; w = Math.max(w, 124); }
      var avail = w - (nL ? 26 + 50 * (nL - 1) : 2) - (nR ? 26 : 2) - 8, tight = avail < 56;
      var type = it.type;
      if (type === 'drive') {
        var big = avail >= 126;
        if (isPend) body = '<span class="l1">' + (big ? ico(locoName(L), 24) : '') + dot(it.card.to, 26) + '</span><span>' + sum + '</span>';
        else body = '<span class="l1">' + (big ? ico(locoName(L), 26) + '<span>nach</span>' : '') + dot(it.card.to, 28) + '</span><small>' + it.dur + (tight ? '' : ' Std') + '</small>';
      } else if (type === 'load') {
        if (isPend) body = '<span class="l1">' + ico(loadName(it.cargo), 24) + (it.n > 1 ? '<span>Wagen ' + (pend.step + 1) + '</span>' : '') + '</span><span>' + sum + '</span>';
        else if (avail >= 146) body = '<span class="l1">' + ico(loadName(it.cargo), 26) + '<span>1 Wagen</span></span><small>' + it.dur + (tight ? '' : ' Std') + '</small>';
        else body = '<span class="l1">' + ico(loadName(it.cargo), 26) + '</span><small>' + it.dur + (tight ? '' : ' Std') + '</small>';
      } else {
        if (isPend) body = '<span class="l1">' + (it.juice ? juiceIco(it.juice.from, it.juice.to, 26, avail) : ico('makejuice', 24)) + '</span><span>' + sum + '</span>';
        else body = '<span class="l1">' + (it.juice ? juiceIco(it.juice.from, it.juice.to, 26, avail) : ico('makejuice', 28)) + (avail >= 124 ? '<span>Saft</span>' : '') + '</span><small>' + it.dur + (tight ? '' : ' Std') + '</small>';
      }
      h += '<div class="pl-card t-' + type + (isPend ? ' pend' : '') + (night ? ' night' : '') + (isFail ? ' fail' : '') + '" style="left:' + (x + 2) + 'px;width:' + w + 'px;padding-left:' + (nL ? 26 + 50 * (nL - 1) : 2) + 'px;padding-right:' + (nR ? 26 : 2) + 'px"' + attrs + '>' + body + extra + '</div>';
      lastRight = x + 2 + w;
    }
    if (last >= 0) h += xBtn(lastRight);
    if (!pend) {
      var endX = X0 + lay.t * PX + 4 + (last >= 0 && items[last].dur === 0 ? 40 : 0), gw = items.length ? 112 : 320;
      if (last >= 0 && items[last].dur === 0) endX = lastRight + 6;
      var nightX = X0 + HZ * PX; gw = Math.min(gw, nightX - endX - 6);
      if (gw >= 70) h += '<div class="pl-ghost" style="left:' + endX + 'px;width:' + gw + 'px">' + ico('arrowdown', 22) + '<span>' + (items.length ? 'Karte' : 'Tippe unten eine Karte an') + '</span></div>';
    }
    $('#pl-lane').innerHTML = h;
    $('#pl-pal').innerHTML = pend ? questionHTML(pend) : paletteHTML(L, lay);
    var pp = $('#pl-pal .pl-pal');
    if (pp) { var lim = pp.getBoundingClientRect().left, sc = pp.getBoundingClientRect().width ? pp.getBoundingClientRect().width / pp.offsetWidth : 1, cl = ['', 'd1', 'd2', 'd3'], ci;
      for (ci = 0; ci < cl.length; ci++) {
        pp.className = 'pl-pal ' + cl[ci];
        var lastB = pp.lastChild; if (!lastB || !lastB.getBoundingClientRect().width) break;
        if ((lastB.getBoundingClientRect().right - lim) / sc <= STRIP_W) break;
      } }

    var p = POS[lay.loc], lo = LOCOOFF[lay.loc] || [0, -62];
    if (p) {
      $('#pl-loco').style.transform = 'translate(' + (p[0] + lo[0]) + 'px,' + (p[1] + lo[1]) + 'px)';
      $('#pl-ring').style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)';
    }
    var used = {};
    items.forEach(function (q) { if (q.type === 'drive' && q.from) used[ekey(q.from, q.card.to)] = true; });
    var gl = S.root.querySelectorAll('.pl-eg');
    for (i = 0; i < gl.length; i++) gl[i].setAttribute('class', used[gl[i].getAttribute('data-e')] ? 'pl-eg on' : 'pl-eg');
  }

  /* Welche Fracht würde hier gerade wirklich abgeliefert? (Probelauf mit einer Abliefern-Karte) */
  function deliverCargos(L, lay) {
    var out = [];
    try {
      var r = root.Sim.run(L, S.plan.concat([{ type: 'deliver' }]), { tolerant: true });
      r.events.forEach(function (e) { if (e.type === 'deliver' && e.planIndex === S.plan.length && out.indexOf(e.cargo) < 0) out.push(e.cargo); });
      if (!out.length) r.fails.forEach(function (f) { if (f.code === 'late' && f.planIndex === S.plan.length && L.orders[f.order]) out.push(L.orders[f.order].cargo); });
    } catch (e) {}
    return out.slice(0, 2);
  }

  function paletteHTML(L, lay) {
    var h = '', nb = root.Sim.neighbours(L, lay.loc), hasYard = L.wagons.some(function (w) { return w.at !== 'train'; });
    var cnt = nb.length + 3 + (hasYard ? 2 : 0), dn = cnt >= 6, dn2 = cnt >= 7;
    h += '<div class="pl-pal">';
    nb.forEach(function (n) {
      h += '<button type="button" class="pl-b drive" data-act="drive" data-to="' + n.to + '">' + '<span class="lc" style="display:contents">' + ico(locoName(L), 38).replace('<svg ', '<svg class="lc" ') + '</span><span class="w">nach</span>' + dot(n.to, 28) + '<span>· ' + n.hours + ' Std</span></button>';
    });
    function can(type) { try { return !root.Sim.run(L, S.plan.concat([{ type: type }]), { tolerant: true }).fails.some(function (f) { return f.planIndex === S.plan.length && f.code !== 'late'; }); } catch (e) { return false; } }
    if (can('load')) h += '<button type="button" class="pl-b load" data-act="load">' + moveIco([L.sources[lay.loc]], 'down', 56) + '<span>Laden</span></button>';
    var jp = juiceParts(L);
    if (jp) h += '<button type="button" class="pl-b juice" data-act="juice">' + juiceIco(jp.from, jp.to, 44) + '<span>Saft</span></button>';
    var dcs = deliverCargos(L, lay);
    if (dcs.length) h += '<button type="button" class="pl-b deliver" data-act="deliver">' + moveIco(dcs, 'up', 56) + '<span>Abliefern</span></button>';
    if (hasYard && can('couple')) h += '<button type="button" class="pl-b cpl" data-act="couple">' + ico('couple', 20) + '<span>Anhängen</span></button>';
    if (hasYard && can('uncouple')) h += '<button type="button" class="pl-b cpl" data-act="uncouple">' + ico('uncouple', 20) + '<span>Abhängen</span></button>';
    return h + '</div>';
  }

  function questionHTML(pend) {
    var stp = pend.steps[pend.step], h = '';
    h += '<div class="pl-q"><div class="pl-qt">' + clockIco(stp.a + stp.b, 44) + '<div><span>Wie spät ist es dann?</span>' + (pend.steps.length > 1 ? '<small>Wagen ' + (pend.step + 1) + ' von ' + pend.steps.length + '</small>' : '') + '</div></div>';
    h += '<div class="pl-sum">' + stp.a + ' + ' + stp.b + ' = ?</div><div class="pl-ans">';
    pend.opts.forEach(function (v) { h += '<button type="button" class="pl-a" data-act="ans" data-v="' + v + '">' + v + '</button>'; });
    return h + '</div></div>';
  }

  function makeOpts(c) {
    var cand = [c - 2, c - 1, c + 1, c + 2].filter(function (v) { return v >= 0; });
    cand.sort(function () { return Math.random() - 0.5; });
    var o = [c, cand[0], cand[1]];
    for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
    return o;
  }

  /* ---------- actions ---------- */
  function addCard(card) {
    if (S.pending) return;
    var probe = root.Sim.run(S.level, S.plan.concat([card]), { tolerant: true });
    var impossible = probe.fails.some(function (f) { return f.planIndex === S.plan.length && f.code !== 'late'; });
    if (impossible) {
      if (root.Sound) root.Sound.sfx('nope');
      var bt = S.root.querySelector('.pl-b[data-act="' + card.type + '"]' + (card.to ? '[data-to="' + card.to + '"]' : ''));
      if (bt && !reduced()) { bt.classList.remove('bad'); void bt.offsetWidth; bt.classList.add('bad'); }
      return;
    }
    S.failIndex = null; S.failText = null; S.failCode = null;
    S.plan.push(card);
    if (root.Sound) root.Sound.sfx('card');
    var lay = layout(S.level, S.plan), it = lay.items[lay.items.length - 1];
    refresh();
    if (!S.pending) popCard(S.plan.length - 1, false);
  }
  function popCard(i, conf) {
    var el = S.root.querySelector('#pl-lane [data-i="' + i + '"]');
    if (!el) return;
    el.className += ' pl-pop';
    if (conf && !reduced()) {
      var fx = $('#pl-fx'), cx = Math.min(STRIP_W - 60, el.offsetLeft + el.offsetWidth / 2), cols = ['#FFC94A', '#E5484D', '#3DBB6C', '#4FD1B5', '#FF8A3D'], n = 14, k;
      for (k = 0; k < n; k++) {
        var s = document.createElement('i'), a = k / n * 6.283 + Math.random() * 0.4, d = 40 + Math.random() * 40;
        s.className = 'pl-cf'; s.style.left = cx + 'px'; s.style.top = '26px'; s.style.background = cols[k % cols.length];
        s.style.setProperty('--dx', (Math.cos(a) * d * 1.3).toFixed(0) + 'px'); s.style.setProperty('--dy', (Math.sin(a) * d - 10).toFixed(0) + 'px'); s.style.setProperty('--r', (Math.random() * 540 - 270).toFixed(0) + 'deg');
        fx.appendChild(s);
      }
      var tk = S.token;
      setTimeout(function () { if (tk === S.token) fx.innerHTML = ''; }, 1000);
    }
  }
  function answer(btn) {
    var pend = S.pending; if (!pend || pend.locked) return;
    var v = parseInt(btn.getAttribute('data-v'), 10), stp = pend.steps[pend.step];
    if (v !== stp.a + stp.b) {
      btn.className = 'pl-a';
      void btn.offsetWidth;
      btn.className = 'pl-a bad';
      return;
    }
    btn.className = 'pl-a good';
    pend.locked = true;
    var tk = S.token, idx = S.plan.length - 1;
    setTimeout(function () {
      if (tk !== S.token || S.pending !== pend) return;
      if (pend.step + 1 < pend.steps.length) {
        pend.step++; pend.locked = false;
        var nx = pend.steps[pend.step]; pend.opts = makeOpts(nx.a + nx.b);
        refresh();
      } else {
        S.pending = null;
        refresh();
        popCard(idx, true);
      }
    }, 420);
  }
  function onClick(e) {
    var t = e.target, a = null;
    while (t && t !== S.root) { if (t.getAttribute && t.getAttribute('data-act')) { a = t; break; } t = t.parentNode; }
    if (!a) return;
    var act = a.getAttribute('data-act');
    if (act === 'drive') addCard({ type: 'drive', to: a.getAttribute('data-to') });
    else if (act === 'load' || act === 'juice' || act === 'deliver' || act === 'couple' || act === 'uncouple') addCard({ type: act });
    else if (act === 'ans') answer(a);
    else if (act === 'undo') { if (root.Sound) root.Sound.sfx('undo'); S.token++; S.pending = null; S.failIndex = null; S.failText = null; S.failCode = null; S.plan.pop(); refresh(); }
    else if (act === 'clear') { S.token++; S.pending = null; S.failIndex = null; S.failText = null; S.failCode = null; S.plan = []; refresh(); }
    else if (act === 'play') { if (S.host.onPlay) S.host.onPlay(S.levelIdx, copyPlan(S.plan)); }
    else if (act === 'menu') { if (S.host.onMenu) S.host.onMenu(); }
  }

  root.Plan = { mount: mount, show: show, hide: hide, legHeading: legHeading, cityPos: function (c) { return POS[c] ? [POS[c][0], POS[c][1]] : null; } };
})(typeof window !== 'undefined' ? window : globalThis);
