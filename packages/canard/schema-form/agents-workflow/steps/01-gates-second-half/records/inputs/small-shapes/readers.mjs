/**
 * Every nesting of a list, a tuple and an object up to three deep, with the condition `/on === 1` at each level in turn,
 * read from outside by a condition and by a formula at every position the lists pass. Nothing is random.
 * Run: node readers.mjs > readers.forms.jsonl
 */
const number = { type: 'number' };
const IF_ON = { controls: { active: '/on === 1' } };
function declare(levels, at, gated) {
  if (at === levels.length) return number;
  const inner = declare(levels, at + 1, gated);
  const own = at === gated;
  if (levels[at] === 'O')
    return own ? { type: 'object', allOf: [{ ...IF_ON, properties: { a: inner } }] } : { type: 'object', properties: { a: inner } };
  const base = levels[at] === 'T' ? { type: 'array', prefixItems: [inner] } : { type: 'array' };
  return own ? { ...base, allOf: [{ ...IF_ON, items: inner }] } : { ...base, items: inner };
}
function fill(levels, at, wide, next) {
  if (at === levels.length) return next();
  if (levels[at] === 'O') return { a: fill(levels, at + 1, wide, next) };
  return Array.from({ length: wide ? 2 : 1 }, () => fill(levels, at + 1, wide, next));
}
const counter = (value) => () => value++;
const shapes = [[]];
for (const levels of shapes) if (levels.length < 3) for (const kind of 'LTO') shapes.push([...levels, kind]);
for (const levels of shapes.slice(1)) {
  const lists = levels.flatMap((kind, at) => (kind === 'O' ? [] : [at]));
  if (lists.length === 0) continue;
  for (let gated = -1; gated < levels.length; gated++) {
    const l = declare(levels, 0, gated);
    const small = fill(levels, 0, false, counter(1));
    const large = fill(levels, 0, true, counter(11));
    const other = fill(levels, 0, true, counter(31));
    for (const moved of [...lists, -1]) {
      const at = '/l' + levels.map((kind, level) => (kind === 'O' ? '/a' : level === moved ? '/1' : '/0')).join('');
      for (const [reader, seen] of Object.entries({
        active: { ...number, default: 5, controls: { active: at + ' !== undefined' } },
        derived: { ...number, controls: { derived: at } },
      })) {
        const properties = { on: number, seen };
        const schema = gated < 0
          ? { type: 'object', properties, allOf: [{ ...IF_ON, properties: { l } }] }
          : { type: 'object', properties: { ...properties, l } };
        const rows = levels[0] === 'O' ? [] : [{ insert: ['l', 0, other[0]] }, { remove: ['l', 0] }];
        const name = [levels.join(''), gated < 0 ? 'root' : gated, moved < 0 ? 'first' : moved, reader].join('/');
        console.log(JSON.stringify({ name: 'read-in/' + name, schema, initial: { l: small }, steps: [{ merge: { on: 1, l: large } }, ...rows, { set: ['on', 0] }, { set: ['on', 1] }, { merge: { l: small } }] }));
        console.log(JSON.stringify({ name: 'read-out/' + name, schema, initial: { on: 1, l: large }, steps: [{ merge: { on: 0, l: small } }, ...(gated < 0 ? [] : rows), { set: ['on', 1] }, { merge: { l: other } }, ...rows] }));
      }
    }
  }
}
