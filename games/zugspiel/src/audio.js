/* Zugspiel – Ton: alles per WebAudio erzeugt (keine Dateien). Global `Sound`.
   Sound.unlock() beim ersten Tippen · Sound.sfx(name) · Sound.music('menu'|'plan'|'film'|null)
   Sound.drive(kind,speed01) pro Bild · Sound.segment(kind,loco) · Sound.setMuted(b) */
(function (root) {
  'use strict';
  var ctx = null, master, musicG, sfxG, noiseBuf, muted = false, mode = null, nextT = 0, step = 0, timer = 0;
  try { muted = localStorage.getItem('zugspiel-mute') === '1'; } catch (e) {}
  var ROOT = { C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392, A: 440, B: 493.88 };
  function hz(n, oct) { return n * Math.pow(2, oct); }
  var PROG = [['C', 'E', 'G'], ['A', 'C', 'E'], ['F', 'A', 'C'], ['G', 'B', 'D']];
  var PENTA = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];

  function unlock() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      try { ctx = new AC(); } catch (e) { ctx = null; return; }
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
      musicG = ctx.createGain(); musicG.gain.value = 0.0; musicG.connect(master);
      sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(master);
      var n = ctx.sampleRate * 1.5; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      startDrone();
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (mode && !timer) startMusic();
  }
  function tone(f, t, dur, type, vol, dest, f2, atk) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    atk = atk || 0.005; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  function noise(t, dur, freq, q, vol, type, dest) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    var g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  var SFX = {
    tap: function (t) { tone(880, t, 0.07, 'sine', 0.25, null, 660); },
    card: function (t) { tone(440, t, 0.14, 'triangle', 0.4, null, 880); tone(1320, t + 0.06, 0.12, 'sine', 0.2); noise(t, 0.04, 3000, 1, 0.15); },
    undo: function (t) { tone(520, t, 0.12, 'triangle', 0.3, null, 260); },
    whistle: function (t) { tone(620, t, 0.55, 'sine', 0.3, null, 600); tone(784, t, 0.55, 'sine', 0.25, null, 770); tone(1240, t + .02, .5, 'sine', .08); },
    horn: function (t) { tone(392, t, 0.6, 'sawtooth', 0.08, null, 380); tone(494, t, 0.6, 'sawtooth', 0.08, null, 480); },
    bell: function (t) { tone(1175, t, 1.0, 'sine', 0.22); tone(1760, t, 0.7, 'sine', 0.1); tone(1175, t + 0.45, 1.0, 'sine', 0.2); },
    pick: function (t) { noise(t, 0.08, 250, 1, 0.5, 'lowpass'); tone(150, t, 0.08, 'sine', 0.2, null, 90); },
    drop: function (t) { noise(t, 0.12, 300, 1, 0.7, 'lowpass'); tone(110, t, 0.12, 'sine', 0.3, null, 60); tone(900, t, 0.04, 'square', 0.04); },
    deliver: function (t) { tone(1318, t, 0.9, 'sine', 0.22); tone(1568, t + 0.1, 0.9, 'sine', 0.16); tone(2093, t + 0.2, 0.8, 'sine', 0.1); },
    clank: function (t) { noise(t, 0.09, 2500, 2, 0.5, 'highpass'); tone(180, t, 0.12, 'square', 0.15, null, 110); tone(340, t + 0.1, 0.1, 'square', 0.1); },
    win: function (t) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, t + i * 0.13, 0.5, 'triangle', 0.3); tone(f * 2, t + i * 0.13, 0.35, 'sine', 0.08); }); tone(1046.5, t + 0.55, 1.2, 'triangle', 0.3); tone(1318.5, t + 0.55, 1.2, 'triangle', 0.2); tone(1568, t + 0.55, 1.2, 'triangle', 0.15); },
    fail: function (t) { tone(330, t, 0.4, 'triangle', 0.4, null, 300); tone(247, t + 0.35, 0.7, 'triangle', 0.4, null, 200); },
    nope: function (t) { tone(196, t, 0.16, 'square', 0.12, null, 185); tone(147, t + 0.14, 0.26, 'square', 0.12, null, 130); },
    star: function (t) { tone(1568, t, 0.3, 'sine', 0.25); tone(2093, t + 0.08, 0.3, 'sine', 0.15); }
  };
  function sfx(name, delay) {
    if (!ctx || muted || !SFX[name]) return;
    try { SFX[name](ctx.currentTime + 0.01 + (delay || 0)); } catch (e) {}
  }
  /* Saftmaschine: brummen + Blubbern */
  function machine(dur) {
    if (!ctx || muted) return; var t = ctx.currentTime;
    var o = tone(70, t, dur, 'sawtooth', 0.12, null, 90, 0.3), i;
    for (i = 0; i < dur * 7; i++) tone(300 + Math.random() * 500, t + Math.random() * dur, 0.1, 'sine', 0.12, null, 700 + Math.random() * 400);
    for (i = 0; i < dur * 2; i++) noise(t + i * 0.5, 0.2, 1200, 2, 0.1);
    sfx('bell', dur);
  }
  /* Fahrgeräusch: Diesel brummt dauerhaft, Dampf schnauft, beide rattern über die Schienenstöße */
  var drone, droneG, nextChuff = 0, nextClack = 0;
  function startDrone() {
    drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 52;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; droneG = ctx.createGain(); droneG.gain.value = 0;
    drone.connect(f); f.connect(droneG); droneG.connect(sfxG); drone.start();
  }
  function drive(kind, sp) {
    if (!ctx) return;
    var t = ctx.currentTime;
    if (kind == null || muted || sp < 0.03) { if (droneG) droneG.gain.setTargetAtTime(0, t, 0.15); return; }
    if (kind === 'diesel') { droneG.gain.setTargetAtTime(0.12 + 0.12 * sp, t, 0.1); drone.frequency.setTargetAtTime(48 + 40 * sp, t, 0.2); }
    else {
      droneG.gain.setTargetAtTime(0, t, 0.1);
      if (t >= nextChuff) { var per = 0.58 - 0.38 * Math.min(1, sp); nextChuff = t + per; noise(t, 0.11, 700, 0.8, 0.45 * (0.5 + sp), 'bandpass'); noise(t + per / 2, 0.07, 1400, 0.8, 0.2, 'bandpass'); }
    }
    if (t >= nextClack) { nextClack = t + 0.75 / (0.3 + 1.7 * sp); noise(t, 0.05, 900, 1.2, 0.16 + 0.1 * sp, 'lowpass'); noise(t + 0.09, 0.04, 800, 1.2, 0.1, 'lowpass'); }
  }
  /* Filmabschnitte */
  function segment(kind, loco) {
    if (!ctx || muted) return;
    if (kind === 'drive') sfx(loco === 'diesel' ? 'horn' : 'whistle');
    else if (kind === 'couple' || kind === 'uncouple') { sfx('clank'); sfx('clank', 0.5); }
    else if (kind === 'fail') sfx('fail');
    else if (kind === 'win') { sfx('win'); }
    if (kind !== 'drive') drive(null, 0);
  }

  /* ---- Musik ---- */
  function bpm() { return mode === 'film' ? 104 : 84; }
  function schedule() {
    if (!ctx || !mode) return;
    var now = ctx.currentTime;
    if (nextT < now) nextT = now + 0.05;
    while (nextT < now + 0.45) { playStep(nextT, step); nextT += 60 / bpm() / 2; step++; }
  }
  function playStep(t, s) {
    var bar = Math.floor(s / 8) % 4, e = s % 8, ch = PROG[bar], root = ROOT[ch[0]], film = mode === 'film', d = 60 / bpm();
    if (e === 0) { // Akkord-Pad
      ch.forEach(function (n) { tone(hz(ROOT[n], 0), t, d * 4.2, 'sine', 0.05, musicG, null, 0.6); });
    }
    if (film) {
      if (e % 2 === 0) tone(hz(root, -2) * (e === 4 ? 1.5 : 1), t, d * 0.9, 'triangle', 0.2, musicG);
      if (e === 0 || e === 4) { tone(90, t, 0.18, 'sine', 0.25, musicG, 45); }
      noise(t, 0.04, 6000, 1, e % 2 ? 0.05 : 0.09, 'highpass', musicG);
      var arp = [0, 1, 2, 1, 0, 2, 1, 2][e]; tone(hz(ROOT[ch[arp]], 1), t, d * 0.55, 'triangle', 0.1, musicG);
      if (e === 0 || e === 3 || e === 6) { var m = PENTA[(bar * 3 + e * 2 + Math.floor(Math.random() * 3)) % PENTA.length]; tone(m, t, d * 0.6, 'sine', 0.13, musicG); tone(m * 2, t, d * 0.3, 'sine', 0.04, musicG); }
    } else {
      if (e === 0 || e === 4) tone(hz(root, -1), t, d * 1.8, 'sine', 0.13, musicG);
      if (e % 2 === 0 && Math.random() < (mode === 'menu' ? 0.7 : 0.45)) {
        var f = PENTA[Math.floor(Math.random() * PENTA.length)];
        tone(f, t, d * 1.2, 'sine', 0.12, musicG); tone(f * 3, t, d * 0.25, 'sine', 0.03, musicG);
      }
    }
  }
  function startMusic() { if (!ctx || timer) return; nextT = 0; step = 0; timer = setInterval(schedule, 120); schedule(); }
  function music(m) {
    if (m === mode) return;
    mode = m;
    if (!ctx) return;
    var t = ctx.currentTime;
    if (!m) { musicG.gain.setTargetAtTime(0, t, 0.2); return; }
    musicG.gain.cancelScheduledValues(t); musicG.gain.setValueAtTime(musicG.gain.value, t); musicG.gain.linearRampToValueAtTime(0.0, t + 0.15);
    musicG.gain.linearRampToValueAtTime(m === 'film' ? 0.55 : 0.5, t + 0.9);
    step = 0; nextT = 0; startMusic();
  }
  function setMuted(b) { muted = !!b; try { localStorage.setItem('zugspiel-mute', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05); return muted; }
  root.Sound = { unlock: unlock, sfx: sfx, music: music, drive: drive, segment: segment, machine: machine, setMuted: setMuted, isMuted: function () { return muted; } };
})(typeof window !== 'undefined' ? window : globalThis);
