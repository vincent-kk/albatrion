/**
 * Print the forms of `types-left-out` of the boundary table, one JSON object a line, without the answers of the model:
 * `node types-left-out.mjs`. Only a stated `type` restricts the value of a field. What a structure or literals tell chooses its node, so none
 * of these forms needs a type to open.
 *
 * branches      one or two branches of a `oneOf` or an `anyOf` without a condition, beside what the field itself declares
 * places        two declarations of one field at the places where an object can write them, both without a condition
 * root          the value of the form itself
 */
const number = { type: 'number' };
const x = { x: number };
const inputs = [
  { set: ['p', 1] },
  { set: ['p', 'a'] },
  { merge: { p: { x: 1 } } },
  { merge: { p: [1] } },
  { set: ['p', null] },
  { set: ['p', '7'] },
];

/** Forms that nobody serves: nothing tells one kind, so the author has to state it, or the literals of two places share no value. */
const UNSERVED = new Set([
  ...['oneOf', 'anyOf'].flatMap((keyword) =>
    ['mixed literals', 'a title', 'mixed literals + a title'].map((branches) => `branches/${keyword}/${branches}/nothing`),
  ),
  'places/properties + allOf/{"enum":[1,2]}/{"enum":["a"]}',
  'places/properties + allOf/{"enum":["a"]}/{"enum":[1,2]}',
]);
const print = (path, schema, rest) => {
  const name = path.join('/');
  if (!UNSERVED.has(name)) console.log(JSON.stringify({ name: 'types-left-out/' + name, schema, ...rest }));
};

const BRANCHES = {
  numbers: { enum: [1, 2] },
  texts: { enum: ['a', 'b'] },
  'mixed literals': { enum: [1, 'a'] },
  'a constant': { const: 1 },
  'a title': { title: 't' },
  number,
  text: { type: 'string' },
  names: { properties: x },
  rows: { items: number },
  'names and rows': { properties: x, items: number },
  object: { type: 'object', properties: x },
  list: { type: 'array', items: number },
  'number or text': { type: ['number', 'string'] },
};
const HOLDERS = {
  nothing: {},
  names: { properties: { y: number } },
  'a constant': { const: 1 },
  number,
  'object or list': { type: ['object', 'array'] },
};
const branchNames = Object.keys(BRANCHES);
for (const keyword of ['oneOf', 'anyOf'])
  branchNames.forEach((first, index) => {
    for (const second of branchNames.slice(index))
      for (const [holder, declared] of Object.entries(HOLDERS)) {
        const written = first === second ? [first] : [first, second];
        const branches = written.map((name) => BRANCHES[name]);
        print(
          ['branches', keyword, written.join(' + '), holder],
          { type: 'object', properties: { p: { ...declared, [keyword]: branches } } },
          { initial: {}, steps: inputs },
        );
      }
  });

const DECLARED = [
  number,
  { type: 'string' },
  { type: ['number', 'string'] },
  { type: ['number', 'null'] },
  { type: ['object', 'array'] },
  { type: ['object', 'null'], properties: x },
  { type: 'object', properties: x },
  { properties: x },
  { items: number },
  { enum: [1, 2] },
  { enum: ['a'] },
  { properties: x, items: number },
];
const piece = (p) => ({ properties: { p } });
const PLACES = {
  'properties + allOf': (a, b) => ({ ...piece(a), allOf: [piece(b)] }),
  'properties + anyOf': (a, b) => ({ ...piece(a), anyOf: [piece(b)] }),
  'properties + oneOf': (a, b) => ({ ...piece(a), oneOf: [piece(b)] }),
  'allOf + anyOf': (a, b) => ({ allOf: [piece(a)], anyOf: [piece(b)] }),
  'two branches': (a, b) => ({ anyOf: [piece(a), piece(b)] }),
  'oneOf + anyOf': (a, b) => ({ oneOf: [piece(a)], anyOf: [piece(b)] }),
};
for (const [place, combine] of Object.entries(PLACES))
  for (const first of DECLARED)
    for (const second of DECLARED)
      print(
        ['places', place, JSON.stringify(first), JSON.stringify(second)],
        { type: 'object', ...combine(first, second) },
        { initial: {}, steps: inputs },
      );

const controls = { active: '/g === 1' };
const g = { g: number };
const filled = { x: { ...number, default: 5 } };
const ROOTS = {
  names: { properties: x },
  rows: { items: number },
  place: { prefixItems: [number] },
  'names and rows': { properties: x, items: number },
  'names in a piece': { allOf: [{ properties: x }] },
  'names and rows in pieces': { allOf: [{ properties: x }, { items: number }] },
  'names under a condition': { properties: g, allOf: [{ controls, properties: filled }] },
  'rows beside a condition': { items: number, properties: g, allOf: [{ controls, properties: filled }] },
  'rows under a condition': { properties: g, allOf: [{ controls, items: number }] },
  'names in a branch': { oneOf: [{ properties: x }] },
  literals: { enum: [1, 2] },
};
/** The value that the form is loaded with, and the inputs after it. The model takes an input to the form only while it is an object. */
const LOADED = {
  nothing: [{}, []],
  null: [null, []],
  object: [{ x: 1, g: 1 }, [{ overwrite: { x: 2, g: 0 } }, { overwrite: { x: 3, g: 1 } }]],
  list: [[1, 2], []],
  number: [3, []],
};
for (const [root, schema] of Object.entries(ROOTS))
  for (const [loaded, [initial, steps]] of Object.entries(LOADED))
    print(['root', root, loaded], schema, { initial, steps });
