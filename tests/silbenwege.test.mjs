import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,eligible,prefers} from '../games/silbenwege/generator.mjs';
import data from '../games/silbenwege/words.mjs';

const full = {rows:7,columns:7,words:8,consonants:31,grade:4,topics:[],
  word_type:'all',umlauts:true,diphthongs:true};
const has = (word,settings={}) => eligible({...full,...settings}).some(([w])=>w===word);

test('Vokale, Lernstand und Wortarten',()=>{
  for (const word of ['Auto','Biene']) {
    assert(has(word));
    assert(!has(word,{diphthongs:false}));
  }
  assert(has('Blüte',{diphthongs:false}));
  assert(!has('Blüte',{umlauts:false}));
  assert(!has('lachen',{consonants:12}));
  assert(has('lachen',{consonants:13}));
  assert(!has('Schule',{consonants:15}));
  assert(has('Schule',{consonants:16}));
  assert(has('Tasse',{word_type:'nouns'}));
  assert(!has('alle',{word_type:'nouns'}));
  assert(!prefers('Schnecke',21));
  assert(prefers('Clown',21));
  assert.throws(()=>generate({...full,word_type:'unknown'}));
});

test('Jahrgangsstufen und Themen',()=>{
  assert(!has('Temperatur',{grade:2}));
  assert(has('Temperatur'));
  assert(!has('Ahorn'));
  assert(has('Ahorn',{topics:['trees']}));
  assert(!has('Ahorn',{topics:['traffic']}));
  assert(!has('Haltestelle'));
  assert(has('Haltestelle',{topics:['traffic']}));
  const topics = ['trees','traffic'];
  const {solution}=generate({...full,topics});
  for (const key of topics) assert(solution.some(({word})=>data.topics[key][1].some(([w])=>w===word)));
});

test('Alle Lernstufen, Priorität, eindeutige Wege und Silben',()=>{
  for (let consonants=1;consonants<=31;consonants++) {
    const options={...full,consonants,word_type:'nouns',diphthongs:false,umlauts:false};
    const pool=eligible(options);
    const {grid,solution}=generate(options);
    assert.equal(solution.length,Math.min(pool.length,8));
    const preferred=pool.filter(([w])=>prefers(w,consonants));
    assert.equal(solution.filter(s=>prefers(s.word,consonants)).length,Math.min(preferred.length,8));
    const used=new Set();
    for(const {word,path,parts} of solution) {
      assert(!word.includes('ß'));
      assert.equal(path.map(i=>grid[i]).join(''),word);
      assert.equal(parts.length,path.length);
      for(const [j,i] of path.entries()) {
        assert(!used.has(i));
        used.add(i);
        if(j) {
          const delta=i-path[j-1];
          assert(Math.abs(delta)===7 || (delta===1 && i%7!==0));
        }
      }
    }
  }
});

test('Wenige Wörter und zu kleines Raster',()=>{
  assert(generate({...full,words:20,consonants:1,word_type:'nouns'}).warning);
  assert.throws(()=>generate({...full,rows:4,columns:4,words:20}));
});
