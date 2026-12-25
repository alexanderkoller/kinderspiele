// Level-design helper.
// Usage: node tools/explore.js <id> [maxList=12] [maxCards=14]
// Lists successful plans (each a distinct card sequence, no useless 0-hour loops) sorted by end hour,
// with the number of successful plans per end hour. Useful to check that only "good" plans pass the deadlines.
const Sim = require('../src/sim.js'); const LEVELS = require('../src/levels.js');
const id = +process.argv[2], maxList = +(process.argv[3] || 12), maxCards = +(process.argv[4] || 14);
const level = LEVELS.find(l => l.id === id);
if (!level) { console.log('no level', id); process.exit(1); }
function moves(loc) {
  const m = Sim.neighbours(level, loc).map(n => ({ type: 'drive', to: n.to }));
  ['load', 'juice', 'deliver'].forEach(t => m.push({ type: t }));   // couple/uncouple are no longer part of the game
  return m;
}
const key = r => { const s = r.state, y = {}; Object.keys(s.yard).sort().forEach(c => { if (s.yard[c].length) y[c] = s.yard[c]; }); return JSON.stringify([s.loc, s.t, s.train, y, s.done]); };
const sols = [];
function dfs(plan, onPath) {
  if (plan.length >= maxCards) return;
  const r0 = Sim.run(level, plan);
  for (const mv of moves(r0.endCity)) {
    const p = plan.concat([mv]), r = Sim.run(level, p);
    if (r.fail && r.fail.code !== 'incomplete') continue;
    if (r.endHour > level.horizon) continue;
    if (r.ok) { sols.push({ plan: p, end: r.endHour }); continue; }
    const k = key(r); if (onPath.has(k)) continue;           // no loops back to an earlier state
    onPath.add(k); dfs(p, onPath); onPath.delete(k);
  }
}
const r0 = Sim.run(level, []); const s0 = new Set([key(r0)]);
dfs([], s0);
const fmt = p => p.map(c => c.type === 'drive' ? '>' + c.to : ({ load: 'L', juice: 'S', deliver: 'ab', couple: '+W', uncouple: '-W' })[c.type]).join(' ');
sols.sort((a, b) => a.end - b.end || a.plan.length - b.plan.length);
const hist = {}; sols.forEach(s => { hist[s.end] = (hist[s.end] || 0) + 1; });
console.log('level', id, level.title, '| successful plans', sols.length, '| per end hour', JSON.stringify(hist));
sols.slice(0, maxList).forEach(s => console.log('  ' + s.end + 'h  [' + s.plan.length + ']  ' + fmt(s.plan)));
(!level.wrong ? [] : (level.wrong.length && level.wrong[0].type ? [level.wrong] : level.wrong)).forEach((w, i) => { const x = Sim.run(level, w); console.log('  wrong#' + i + ': ' + (x.ok ? 'SUCCEEDS!' : x.fail.code + ' @' + x.fail.t + 'h ' + x.fail.city) + '  ' + fmt(w)); });
