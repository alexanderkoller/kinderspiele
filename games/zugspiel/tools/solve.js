// Usage: node tools/solve.js            -> checks every level
//        node tools/solve.js 4          -> only level id 4
// For each level: finds the fastest successful plan (BFS over cards, dedup by state), counts successful plans
// (distinct card sequences, capped), verifies level.par == fastest endHour, level.solution succeeds with stars 3,
// and every plan in level.wrong fails.
const Sim = require('../src/sim.js'); const LEVELS = require('../src/levels.js');
function moves(level, loc) {
  const m = Sim.neighbours(level, loc).map(n => ({ type: 'drive', to: n.to }));
  ['load', 'juice', 'deliver'].forEach(t => m.push({ type: t }));
  return m;
}
// yard is normalised (empty cities dropped) so 'uncouple + couple' does not create a fake new state
function key(r) { const s = r.state, y = {}; Object.keys(s.yard).sort().forEach(c => { if (s.yard[c].length) y[c] = s.yard[c]; }); return JSON.stringify([s.loc, s.t, s.train, y, s.done]); }
function solve(level, maxCards = 16) {
  let frontier = [{ plan: [], city: level.start }], seen = new Set(), best = null, nsol = 0;
  for (let depth = 0; depth < maxCards && frontier.length; depth++) {
    const next = [];
    for (const { plan, city } of frontier) {
      for (const mv of moves(level, city)) {
        const p = plan.concat([mv]), r = Sim.run(level, p);
        if (r.fail && r.fail.code !== 'incomplete') continue;          // card failed
        if (r.endHour > level.horizon) continue;
        if (r.ok) { nsol++; if (!best || r.endHour < best.endHour) best = { plan: p, endHour: r.endHour }; continue; }
        const k = key(r); if (seen.has(k)) continue; seen.add(k); next.push({ plan: p, city: r.endCity });
      }
    }
    frontier = next;
  }
  return { best, nsol };
}
const only = process.argv[2] ? +process.argv[2] : null; let bad = 0;
LEVELS.filter(l => only === null || l.id === only).forEach(l => {
  const out = [], r = Sim.run(l, l.solution);
  if (!r.ok) out.push('SOLUTION FAILS: ' + JSON.stringify(r.fail)); else if (r.stars !== 3) out.push('solution is not 3 stars (endHour ' + r.endHour + ' > par ' + l.par + ')');
  const s = solve(l);
  if (!s.best) out.push('NO SOLUTION FOUND'); else if (s.best.endHour !== l.par) out.push('par ' + l.par + ' but fastest is ' + s.best.endHour + ': ' + JSON.stringify(s.best.plan.map(c => c.type[0] + (c.to || ''))));
  // levels 1-3 store a single wrong plan (array of cards); newer levels store an array of plans
  const wrongs = !l.wrong ? [] : (l.wrong.length && l.wrong[0].type ? [l.wrong] : l.wrong);
  wrongs.forEach((w, i) => { const x = Sim.run(l, w); if (x.ok) out.push('wrong plan #' + i + ' SUCCEEDS'); });
  if (!wrongs.length) out.push('no wrong plan given');
  // round 2 rules: train starts empty, no couple/uncouple cards anywhere, 3..14 cards per solution
  if (l.wagons && l.wagons.length) out.push('level has start wagons (must be wagons: [])');
  [l.solution].concat(wrongs).forEach((p, i) => { if (p.some(c => c.type === 'couple' || c.type === 'uncouple')) out.push((i ? 'wrong plan #' + (i - 1) : 'solution') + ' uses couple/uncouple'); });
  if (l.solution.length < 3 || l.solution.length > 14) out.push('solution has ' + l.solution.length + ' cards (3..14 allowed)');
  console.log('level', l.id, l.title, '| fastest', s.best && s.best.endHour, 'cards', s.best && s.best.plan.length, '| distinct successful plans (state-deduped frontier)', s.nsol, out.length ? '\n   ! ' + out.join('\n   ! ') : ' OK');
  bad += out.length;
});
process.exit(bad ? 1 : 0);
