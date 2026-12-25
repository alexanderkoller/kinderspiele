/* Bild-Gründe statt Text (für Leseanfänger). Global `Icons`.
   Icons.fail(code, h) -> SVG-String (Breite ~ 1.9*h) */
(function (root) {
  'use strict';
  var WAGON = '<rect x="2" y="-48" width="86" height="34" rx="5" fill="#C98B4B" stroke="#0E1730" stroke-width="2"/><path d="M24,-48 v34 M45,-48 v34 M66,-48 v34" stroke="#0E1730" stroke-width="2" opacity=".45"/><rect x="-8" y="-20" width="106" height="6" rx="3" fill="#0E1730"/><circle cx="20" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/><circle cx="70" cy="-10" r="10" fill="#0E1730" stroke="#E8E2D0" stroke-width="2.5"/>';
  var ORANGE = '<circle cx="0" cy="-2" r="15" fill="#FF8A3D" stroke="#B4541A" stroke-width="1.5"/><ellipse cx="5.25" cy="-17" rx="6.75" ry="3.3" fill="#5FB35A"/>';
  var BOTTLE = '<rect x="-8" y="-12" width="16" height="24" rx="4" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-4" y="-19" width="8" height="8" fill="#FFB020" stroke="#A8601A" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="5" rx="2" fill="#4FD1B5"/><rect x="-8" y="-3" width="16" height="8" fill="#FFF7E6"/>';
  var FACTORY = '<rect x="-30" y="-8" width="60" height="30" rx="3" fill="#FFF1CF" stroke="#0E1730" stroke-width="3"/><path d="M-30,-8 L-15,-24 V-8 M-15,-8 L0,-24 V-8 M0,-8 L15,-24 V-8 M15,-8 L30,-24 V-8" fill="#4FD1B5" stroke="#0E1730" stroke-width="2.5" stroke-linejoin="round"/><rect x="18" y="-34" width="10" height="26" fill="#8A3F33" stroke="#0E1730" stroke-width="2.5"/><circle cx="-12" cy="-14" r="9" fill="#FF8A3D" stroke="#0E1730" stroke-width="2.5"/>';
  var CLOCK = '<circle cx="0" cy="0" r="22" fill="#FFF7E6" stroke="#0E1730" stroke-width="3.5"/><path d="M0,0 V-14 M0,0 L10,6" stroke="#E5484D" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="0" r="2.5" fill="#0E1730"/>';
  var MOON = '<path d="M10,-22 A24,24 0 1 0 22,10 A19,19 0 1 1 10,-22 z" fill="#FFC94A" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/>';
  var FLAG = '<path d="M-10,22 V-22" stroke="#0E1730" stroke-width="4" stroke-linecap="round"/><path d="M-8,-21 h26 l-7,10 l7,10 h-26 z" fill="#E5484D" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/>';
  var CHECK = '<path d="M-18,2 l12,12 l24,-28" fill="none" stroke="#3DBB6C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
  function g(x, y, s, body) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + body + '</g>'; }
  function wagons(n) { var o = '', i; for (i = 0; i < n; i++) o += g(-70 + i * 52, 18, 0.46, WAGON); return o; }
  var BUILD = {
    nowagon: function () { return wagons(4) + g(0, -10, 0.0001, ''); },
    nosource: function () { return g(0, 6, 1.3, ORANGE); },
    nofactory: function () { return g(0, 8, 1.15, FACTORY); },
    noorange: function () { return g(-26, 6, 1.1, ORANGE) + g(30, 8, 1.2, BOTTLE); },
    nothing: function () { return g(0, 20, 0.75, WAGON) + g(0, -24, 0.7, FLAG); },
    late: function () { return g(0, 0, 1.3, CLOCK); },
    night: function () { return g(0, 0, 1.4, MOON); },
    incomplete: function () { return g(0, 0, 1.4, FLAG); },
    nocouple: function () { return g(0, 20, 0.75, WAGON); },
    noedge: function () { return g(0, 20, 0.75, WAGON); }
  };
  var CROSSED = { nowagon: 1, nosource: 1, nofactory: 1, noorange: 1, nothing: 1, nocouple: 1, noedge: 1 };
  /* viewBox 0 0 190 100 */
  function fail(code, h) {
    var b = (BUILD[code] || BUILD.incomplete)();
    var sign = CROSSED[code] ? '<circle cx="95" cy="50" r="42" fill="none" stroke="#E5484D" stroke-width="9"/><path d="M65,20 L125,80" stroke="#E5484D" stroke-width="9" stroke-linecap="round"/>' : '';
    var extra = code === 'late' || code === 'incomplete' || code === 'night' ? '<circle cx="150" cy="22" r="18" fill="#E5484D" stroke="#0E1730" stroke-width="3"/><rect x="147" y="10" width="6" height="14" rx="3" fill="#FFF7E6"/><circle cx="150" cy="30" r="3.4" fill="#FFF7E6"/>' : '';
    return '<svg aria-hidden="true" viewBox="0 0 190 100" width="' + Math.round(h * 1.9) + '" height="' + h + '" style="display:block"><g transform="translate(95 50)">' + b + '</g>' + sign + extra + '</svg>';
  }
  root.Icons = { fail: fail };
})(typeof window !== 'undefined' ? window : globalThis);
