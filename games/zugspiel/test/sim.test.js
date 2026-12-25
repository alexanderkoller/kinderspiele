const assert = require('assert'); const Sim = require('../src/sim.js'); const LV = require('../src/levels.js');
LV.forEach(l => { const r = Sim.run(l, l.solution); assert(r.ok, 'level ' + l.id + ' solution: ' + JSON.stringify(r.fail)); assert(r.endHour <= l.par, 'par ' + l.id); assert.equal(r.stars, 3);
  if (l.wrong) { const w = Sim.run(l, l.wrong); assert(!w.ok, 'wrong plan should fail ' + l.id); console.log('level', l.id, 'wrong ->', w.fail.code, 'at card', w.fail.planIndex); } });
assert.equal(Sim.run(LV[0], [{type:'drive',to:'C'},{type:'deliver'}]).fail.code, 'nothing');
assert.equal(Sim.run(LV[0], [{type:'drive',to:'C'},{type:'load'}]).fail.code, 'nosource');
assert.equal(Sim.run(LV[0], [{type:'load'}]).fail.code, 'incomplete');
console.log('sim ok');
