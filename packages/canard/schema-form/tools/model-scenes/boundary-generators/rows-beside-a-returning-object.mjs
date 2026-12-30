/**
 * Print the forms of `rows-beside-a-returning-object` of the boundary table, one JSON object a line, without the answers of the
 * model: `node tools/model-scenes/boundary-generators/rows-beside-a-returning-object.mjs`. Nothing is drawn.
 *
 * A recursive definition brings a field of its own kind beside a piece with rows. On the first level the type of an object always
 * applies and leaves the rows out. On the levels below everything stands behind the
 * condition of the level, so the field can have a node for the rows there, which no level above has. The names list the type that
 * is stated, how the rows are written, where a condition stands, and what is loaded.
 */
const NUMBER = { type: 'number' };
const A = { $ref: '#/$defs/A' };
const B = { $ref: '#/$defs/B' };
const when = (active, piece) => ({ ...piece, controls: { active } });
const V = '/v === 1';
const STATED = { 'an object': { type: 'object' }, 'an object in a list': { type: ['object'] } };
const ROWS = { items: (row) => ({ items: row }), prefixItems: (row) => ({ prefixItems: [row] }) };
const CONDITIONS = {
  nowhere: [(rows) => rows(B), false],
  'on the row': [(rows) => rows(B), true],
  'beside its reference': [(rows) => rows(when(V, B)), false],
  'on the field': [(rows) => when(V, rows(B)), false],
  'on both': [(rows) => when(V, rows(B)), true],
};
const LOADS = {
  objects: { go: 1, next: { go: 1, next: { go: 0, next: { go: 1 } } } },
  'a list below': { go: 1, next: { go: 1, next: [{ q: 2 }, { q: 3 }] } },
  'a list first': { go: 1, next: [{ q: 2 }] },
};
for (const [said, stated] of Object.entries(STATED))
  for (const [kind, rows] of Object.entries(ROWS))
    for (const [place, [write, isOnRow]] of Object.entries(CONDITIONS))
      for (const [given, r] of Object.entries(LOADS)) {
        const pieces = [when('../go === 1', A), stated, write(rows)];
        const definition = { properties: { q: NUMBER } };
        console.log(
          JSON.stringify({
            name: `rows-beside-a-returning-object/${said}/${kind}/${place}/${given}`,
            schema: {
              type: 'object',
              properties: { v: NUMBER, r: A },
              $defs: {
                A: { properties: { go: NUMBER }, allOf: pieces.map((next) => ({ properties: { next } })) },
                B: isOnRow ? when(V, definition) : definition,
              },
            },
            initial: { v: 0, r },
            steps: [{ set: ['v', 1] }, { set: [['r', 'go'], 0] }, { set: [['r', 'go'], 1] }, { set: ['v', 0] }],
          }),
        );
      }
