/**
 * Print the forms of `implied-beside-fixed` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/implied-beside-fixed.mjs`. Nothing is drawn.
 *
 * A structure or literals imply the kind of a field, and a type that always applies says it is another kind. The type gives
 * the field its node, also while a condition elsewhere in the field makes the engine select among its declarations. The names
 * list where the field stands, what implies the kind, how the type is written, where a condition stands, and the type.
 */
const NUMBER = { type: 'number' };
const IMPLIED = {
  items: { items: NUMBER },
  properties: { properties: { x: NUMBER } },
  both: { properties: { x: NUMBER }, items: NUMBER },
  prefixItems: { prefixItems: [NUMBER] },
  booleans: { enum: [true, false] },
};
const TYPES = {
  number: NUMBER,
  text: { type: 'string' },
  'number or null': { type: ['number', 'null'] },
  'number or text': { type: ['number', 'string'] },
};
/** How the type that always applies is written: the keys beside the structure, and the definitions. */
const SPELLINGS = {
  'in allOf': (type) => ({ allOf: [type] }),
  'in a target': (type, $defs) => (($defs.D = type), { $ref: '#/$defs/D' }),
  'in the allOf of a target': (type, $defs) => (($defs.D = { allOf: [type] }), { $ref: '#/$defs/D' }),
};
const add = (own, piece) => ({ ...own, allOf: [...(own.allOf ?? []), piece] });
/** Where a condition stands; `path` leads from the field to `a`. */
const CONDITIONS = {
  none: (own) => own,
  'in a piece': (own, path) => add(own, { title: 'on', controls: { active: `${path} === 1` } }),
  'in a piece with a default': (own, path) => add(own, { default: 8, controls: { active: `${path} === 1` } }),
  'in a target': (own, path, $defs) => (($defs.E = { title: 'on', controls: { active: `${path} === 1` } }), add(own, { $ref: '#/$defs/E' })),
  'on the field': (own, path) => ({ ...own, controls: { active: `${path} !== 2` } }),
};
const PLACES = {
  field: [(p) => ({ p }), ['p'], (p) => ({ p }), '../a'],
  row: [(p) => ({ r: { type: 'array', items: p } }), ['r', 0], (p) => ({ r: [p] }), '/a'],
  'place of a tuple': [(p) => ({ r: { type: 'array', prefixItems: [p] } }), ['r', 0], (p) => ({ r: [p] }), '/a'],
};
const VALUES = [1, 'x', '2', true, null, { x: 3 }, [4]];

for (const [place, [declare, address, fill, path]] of Object.entries(PLACES))
  for (const [implied, structure] of Object.entries(IMPLIED))
    for (const [spelling, write] of Object.entries(SPELLINGS))
      for (const [condition, limit] of Object.entries(CONDITIONS))
        for (const [name, type] of Object.entries(TYPES)) {
          const $defs = {};
          const p = limit({ ...structure, ...write(type, $defs) }, path, $defs);
          const set = (value) => ({ set: [address, value] });
          const turn = (a) => ({ set: [['a'], a] });
          console.log(
            JSON.stringify({
              name: `implied-beside-fixed/${place}/${implied}/${spelling}/${condition}/${name}`,
              schema: { type: 'object', properties: { a: NUMBER, ...declare(p) }, $defs },
              initial: { a: 0, ...fill(1) },
              steps: [
                turn(1),
                turn(0),
                ...VALUES.flatMap((value) => [set(value), turn(1), turn(0)]),
                { overwrite: { a: 1, ...fill('7') } },
                { merge: { a: 0, ...fill({ x: 5 }) } },
              ],
            }),
          );
        }
