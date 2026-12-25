/* Simulation: pure logic, no DOM. Global `Sim` (browser) / module.exports (node). All times are whole hours. */
(function (root) {
  'use strict';
  var TEXT = {
    nosource: 'Hier gibt es nichts zum Laden.',
    nowagon: 'Der Zug ist voll!',
    nofactory: 'Hier ist keine Saftfabrik.',
    noorange: 'Kein Wagen mit Früchten für den Saft.',
    nothing: 'Hier will niemand diese Ladung.',
    late: 'Zu spät! Die Frist war schon vorbei.',
    noedge: 'Hier gibt es kein Gleis dorthin.',
    night: 'Es ist schon 12 Uhr. Die Nacht beginnt.',
    nocouple: 'Hier steht kein Wagen zum Anhängen.',
    incomplete: 'Ein Auftrag ist noch nicht erledigt.'
  };

  function edgeHours(level, a, b) {
    for (var i = 0; i < level.edges.length; i++) {
      var e = level.edges[i];
      if ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)) return e[2];
    }
    return null;
  }

  function neighbours(level, c) {
    var out = [];
    level.edges.forEach(function (e) {
      if (e[0] === c) out.push({ to: e[1], hours: e[2] });
      else if (e[1] === c) out.push({ to: e[0], hours: e[2] });
    });
    return out;
  }

  /* run(level, plan) -> result
     events: [{type, planIndex, t0, t1, city, ...}]  (type: drive|load|juice|deliver|couple|uncouple|fail)
     cards:  [{planIndex, t0, t1}]  start/end hour of every card that ran
     ok: all orders delivered in time with no failure                                       */
  function run(level, plan, opts) {
    var tolerant = !!(opts && opts.tolerant), recipes = level.recipes || { orange: 'juice' };
    var t = 0, loc = level.start, events = [], cards = [], fail = null;
    var train = [];                       // wagons coupled to the loco, in order (first = next to loco)
    var yard = {};                        // city -> wagons standing there
    level.wagons.forEach(function (w) {
      var wg = { id: w.id, cargo: w.cargo || null };
      if (w.at === 'train') train.push(wg); else { (yard[w.at] = yard[w.at] || []).push(wg); }
    });
    var nextId = 0; level.wagons.forEach(function (w) { nextId = Math.max(nextId, w.id); });
    var orders = level.orders.map(function (o) { return { cargo: o.cargo, to: o.to, by: o.by, done: false }; });
    var snapshot = function () { return train.map(function (w) { return { id: w.id, cargo: w.cargo }; }); };
    var firstFail = null, fails = [];

    // records a failure; in tolerant mode (planner layout) the card is just skipped, otherwise the run stops
    function bad(i, code, extra) {
      var f = { planIndex: i, code: code, text: TEXT[code], t: t, city: loc };
      for (var k in (extra || {})) f[k] = extra[k];
      if (!firstFail) firstFail = f;
      fails.push(f);
      if (!tolerant) { fail = f; events.push({ type: 'fail', planIndex: i, t0: t, t1: t, city: loc, code: code, text: TEXT[code] }); }
    }

    for (var i = 0; i < plan.length && !fail; i++) {
      var c = plan[i], t0 = t, nf = firstFail;
      if (c.type === 'drive') {
        var h = edgeHours(level, loc, c.to);
        if (h == null) bad(i, 'noedge');
        else {
          events.push({ type: 'drive', planIndex: i, t0: t, t1: t + h, from: loc, to: c.to, hours: h, train: snapshot() });
          t += h; loc = c.to;
        }
      } else if (c.type === 'load') {
        var src = level.sources[loc], emp = train.filter(function (w) { return !w.cargo; })[0], created = false;
        if (!src) bad(i, 'nosource');
        else if (!emp && train.length >= (level.maxWagons || 4)) bad(i, 'nowagon');
        else {
          if (!emp) { emp = { id: ++nextId, cargo: null }; train.push(emp); created = true; }
          events.push({ type: 'load', planIndex: i, t0: t, t1: t + level.loadHrs, city: loc, wagon: emp.id, cargo: src, created: created });
          emp.cargo = src; t += level.loadHrs;
        }
      } else if (c.type === 'juice') {
        var os = train.filter(function (w) { return w.cargo && recipes[w.cargo]; });
        if (loc !== level.factory) bad(i, 'nofactory');
        else if (!os.length) bad(i, 'noorange');
        else {
          events.push({ type: 'juice', planIndex: i, t0: t, t1: t + level.juiceHrs, city: loc, wagons: os.map(function (w) { return w.id; }),
            fromCargo: os.map(function (w) { return w.cargo; }), toCargo: os.map(function (w) { return recipes[w.cargo]; }) });
          os.forEach(function (w) { w.cargo = recipes[w.cargo]; }); t += level.juiceHrs;
        }
      } else if (c.type === 'deliver') {
        var did = false;
        for (var j = 0; j < orders.length && !fail; j++) {
          var o = orders[j];
          if (o.done || o.to !== loc) continue;
          var w = null;
          for (var q = 0; q < train.length; q++) if (train[q].cargo === o.cargo) { w = train[q]; break; }
          if (!w) continue;
          var late = t > o.by;
          if (late) { bad(i, 'late', { order: j, by: o.by }); if (!tolerant) events.splice(events.length - 1, 0, { type: 'deliver', planIndex: i, t0: t, t1: t, city: loc, wagon: w.id, cargo: o.cargo, order: j, late: true, by: o.by }); break; }
          events.push({ type: 'deliver', planIndex: i, t0: t, t1: t, city: loc, wagon: w.id, cargo: o.cargo, order: j, late: false, by: o.by });
          w.cargo = null; o.done = true; did = true;
        }
        if (!did && firstFail === nf) bad(i, 'nothing');
      } else if (c.type === 'couple') {
        var y = yard[loc] || [];
        if (!y.length) bad(i, 'nocouple');
        else { var wg = y.shift(); train.push(wg); events.push({ type: 'couple', planIndex: i, t0: t, t1: t, city: loc, wagon: wg.id }); }
      } else if (c.type === 'uncouple') {
        if (!train.length) bad(i, 'nocouple');
        else { var wd = train.pop(); (yard[loc] = yard[loc] || []).push(wd); events.push({ type: 'uncouple', planIndex: i, t0: t, t1: t, city: loc, wagon: wd.id }); }
      }
      if (!fail && !tolerant && t > level.horizon) { bad(i, 'night'); break; }
      if (!fail) cards.push({ planIndex: i, t0: t0, t1: t });
    }
    var allDone = orders.every(function (o) { return o.done; });
    if (!fail && !firstFail && !allDone) {
      fail = { planIndex: null, code: 'incomplete', text: TEXT.incomplete, t: t, city: loc };
      events.push({ type: 'fail', planIndex: null, t0: t, t1: t, city: loc, code: 'incomplete', text: TEXT.incomplete });
    }
    var ok = !fail && !firstFail;
    return {
      ok: ok, events: events, cards: cards, fail: fail || firstFail, endHour: t, endCity: loc,
      stars: ok ? (t <= level.par ? 3 : 2) : 0,
      delivered: orders.map(function (o) { return o.done; }), fails: fails,
      state: { loc: loc, t: t, train: snapshot(), yard: JSON.parse(JSON.stringify(yard)), done: orders.map(function (o) { return o.done; }) }
    };
  }

  /* hour at which the next card would start after the first n cards (ignores errors; used by the planner UI) */
  function hourAfter(level, plan) {
    var r = run(level, plan);
    return r.fail && r.fail.planIndex !== null && r.fail.planIndex < plan.length ? null : r.endHour;
  }

  var api = { run: run, hourAfter: hourAfter, edgeHours: edgeHours, neighbours: neighbours, TEXT: TEXT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
