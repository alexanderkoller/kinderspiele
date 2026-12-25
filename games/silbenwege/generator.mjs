import words from './words.mjs';

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function eligible(options) {
  const {consonants, grade, topics, word_type, umlauts, diphthongs} = options;
  if (!['all','nouns'].includes(word_type) || ![2,4].includes(grade))
    throw Error('Bitte Wortart und Jahrgang prüfen.');
  const known = words.stages.slice(0, consonants);
  const later = words.stages.slice(consonants).filter(g => g.length > 1);
  const pool = new Map([...words.base, ...(grade === 4 ? words.advanced : []),
    ...topics.flatMap(key => words.topics[key][1])]);
  return [...pool].filter(([word, parts]) => {
    const s = word.toLowerCase();
    if (word.length <= 2 || parts.length < 2 || (word_type === 'nouns' && word[0] === s[0])) return false;
    if (!diphthongs && parts.some(p => (p.match(/[aeiouäöü]/gi) || []).length > 1)) return false;
    if (later.some(g => s.includes(g))) return false;
    return [...s].every((c,i) => {
      if ('aeiou'.includes(c) || (umlauts && 'äöü'.includes(c))) return true;
      if (c === 'c' && /[hk]/.test(s[i+1])) return known.includes(s.slice(i,i+2));
      return known.includes(c === 'q' ? 'qu' : c);
    });
  });
}

export function prefers(word, stage) {
  const g = words.stages[stage-1];
  return g === 'c' ? /c(?![hk])/i.test(word) : word.toLowerCase().includes(g);
}

// Extend a path only through empty squares, without moving left.
function place(grid, columns, length) {
  function extend(path) {
    if (path.length === length) return path;
    const i = path.at(-1), next = [i-columns, i+columns];
    if ((i+1) % columns) next.push(i+1);
    for (const j of shuffle(next)) {
      if (grid[j] !== null || path.includes(j)) continue;
      const result = extend([...path,j]);
      if (result) return result;
    }
  }
  for (const i of shuffle([...grid.keys()])) {
    if (grid[i] === null) {
      const result = extend([i]);
      if (result) return result;
    }
  }
}

export function generate(o) {
  const {rows, columns, words:count, consonants} = o;
  if (![rows,columns,count,consonants].every(Number.isInteger) ||
      rows<4 || rows>12 || columns<4 || columns>12 || count<1 || count>20 ||
      consonants<1 || consonants>words.stages.length) throw Error('Bitte die Einstellungen prüfen.');
  const pool = eligible(o), n = Math.min(count,pool.length), warnings = [];
  if (!n) throw Error('Keine passenden Wörter. Bitte den Lernstand ändern.');
  if (n<count) warnings.push(`Nur ${n} passende Wörter verfügbar.`);
  const topicSets = o.topics.map(key => {
    const [label,entries] = words.topics[key];
    const names = new Set(entries.map(([w]) => w));
    if (!pool.some(([w]) => names.has(w))) warnings.push(`Noch keine passenden Wörter für „${label}“.`);
    return names;
  });
  const vowels = [...(o.umlauts ? 'aeiouäöü' : 'aeiou')];
  const fillers = [...vowels];
  for (const g of words.stages.slice(0,consonants))
    for (const v of vowels) fillers.push(g+v,v+g);
  for (let attempt=0; attempt<250 && n*2<=rows*columns; attempt++) {
    const ordered = shuffle(pool).sort(([a],[b]) => prefers(b,consonants)-prefers(a,consonants));
    const selected = new Set();
    for (const set of topicSets) {
      const item = ordered.find(entry => set.has(entry[0]) && !selected.has(entry));
      if (item && selected.size<n) selected.add(item);
    }
    for (const entry of ordered) {
      if (selected.size===n) break;
      selected.add(entry);
    }
    const grid = Array(rows*columns).fill(null), solution = [];
    for (const [word,parts] of [...selected].sort((a,b)=>b[1].length-a[1].length)) {
      const path = place(grid,columns,parts.length);
      if (!path) break;
      path.forEach((i,j) => grid[i]=parts[j]);
      solution.push({word,parts,path});
    }
    if (solution.length!==n) continue;
    solution.sort((a,b)=>a.word.localeCompare(b.word,'de'));
    for (const i of grid.keys()) if (!grid[i]) {
      const f = fillers[Math.floor(Math.random()*fillers.length)];
      grid[i] = Math.random()<.5 ? f : f[0].toUpperCase()+f.slice(1);
    }
    return {grid,solution,warning:warnings.join(' ')};
  }
  throw Error('Bitte ein größeres Raster oder weniger Wörter wählen.');
}
