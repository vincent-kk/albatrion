/**
 * Print the forms of `conditional-types` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/conditional-types.mjs`. Nothing is drawn.
 *
 * Only pieces with a condition state a type for a field. While none applies, the field takes every value; while one does, its type
 * reads the value, and what it cannot read comes back when the condition ends. Every form gets a text, a text that spells a
 * number, a number, a boolean, null, an object and a list, with the condition off, on, off and on again. The names list where the
 * field stands, the keyword that holds the pieces, how a piece is spelled, and the types.
 */
const NUMBER = { type: 'number' };
const STRING = { type: 'string' };
const OBJECT = { type: 'object', properties: { m: { ...NUMBER, default: 1 } } };

/** The pieces: one for each value of `a` from 1 on. */
const TYPES = {
  number: [NUMBER],
  string: [STRING],
  boolean: [{ type: 'boolean' }],
  null: [{ type: 'null' }],
  'number or null': [{ type: ['number', 'null'] }],
  'number and string': [NUMBER, STRING],
  object: [OBJECT],
  list: [{ type: 'array', items: NUMBER }],
  'object and string': [OBJECT, STRING],
  'an inferred object': [{ properties: OBJECT.properties }],
  'a literal': [{ enum: [5, 6] }],
};
/** How a piece states its type and its condition; the definitions it needs go to `define`. */
const SPELLINGS = {
  inline: (type, condition) => ({ ...type, ...condition }),
  'beside a reference': (type, condition, define) => ({ ...define(type), ...condition }),
  'in the target': (type, condition, define) => define({ ...type, ...condition }),
  'in a chain': (type, condition, define) => define({ ...define(type), ...condition }),
};
const PLACES = {
  field: [(p) => ({ p }), ['p'], (p) => ({ p }), '../a'],
  row: [(p) => ({ r: { type: 'array', items: p } }), ['r', 0], (p) => ({ r: [p] }), '/a'],
};
const VALUES = ['abc', '5', 5, true, null, { m: 3 }, [4]];

for (const [place, [declare, address, fill, path]] of Object.entries(PLACES))
  for (const keyword of ['allOf', 'oneOf', 'anyOf'])
    for (const [spelling, write] of Object.entries(SPELLINGS))
      for (const [name, types] of Object.entries(TYPES)) {
        const $defs = {};
        const define = (schema) => {
          const key = `D${Object.keys($defs).length}`;
          $defs[key] = schema;
          return { $ref: `#/$defs/${key}` };
        };
        const pieces = types.map((type, index) =>
          write(type, { controls: { active: `${path} === ${index + 1}` } }, define),
        );
        const set = (value) => ({ set: [address, value] });
        const turn = (a) => ({ set: [['a'], a] });
        console.log(
          JSON.stringify({
            name: `conditional-types/${place}/${keyword}/${spelling}/${name}`,
            schema: {
              type: 'object',
              properties: { a: NUMBER, ...declare({ [keyword]: pieces }) },
              $defs,
            },
            initial: { a: 0, ...fill(VALUES[0]) },
            steps: [
              ...VALUES.flatMap((value) => [turn(0), set(value), turn(1), turn(types.length), turn(0)]),
              turn(1),
              ...VALUES.map(set),
              { overwrite: { a: 1, ...fill('6') } },
              { overwrite: { a: 0, ...fill('6') } },
            ],
          }),
        );
      }
