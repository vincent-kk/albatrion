/**
 * Print the forms of `structure-beside-a-type` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/structure-beside-a-type.mjs`. Nothing is drawn.
 *
 * `properties` or `items` tell what a field without a type is, and a piece with a condition states another type or a literal. The
 * type narrows the value while the piece applies and takes nothing away: the children have their values again when it leaves,
 * also when the value came while it applied. The names list where the field stands, where the piece is written and whether it
 * comes first, where the structure is written, what the piece says, and the structure.
 */
const NUMBER = { type: 'number' };
const STRUCTURES = { fields: [{ properties: { x: NUMBER } }, { x: 1 }], rows: [{ items: NUMBER }, [4]] };
const WRITTEN = {
  'on the field': (structure) => structure,
  'in an allOf': (structure) => ({ allOf: [structure] }),
  'in a target': () => ({ $ref: '#/$defs/T' }),
  'in a branch': (structure) => ({ anyOf: [structure] }),
};
const SAID = { number: NUMBER, text: { type: 'string' }, null: { type: 'null' }, literal: { const: 5 } };
const chosen = (piece) => ({ ...piece, controls: { active: '/a === 1' } });
/** What the object states about the field `p`, given the field with its structure and the piece. */
const PIECES = {
  'on the field, first': (field, piece) => ({ properties: { p: { ...field, allOf: [chosen(piece), ...(field.allOf ?? [])] } } }),
  'on the field, last': (field, piece) => ({ properties: { p: { ...field, allOf: [...(field.allOf ?? []), chosen(piece)] } } }),
  'around the field, first': (field, piece) => ({ allOf: [chosen({ properties: { p: piece } }), { properties: { p: field } }] }),
  'around the field, last': (field, piece) => ({ allOf: [{ properties: { p: field } }, chosen({ properties: { p: piece } })] }),
};
const PLACES = {
  property: [(object) => ({ o: { type: 'object', ...object } }), (p) => ({ o: { p } })],
  row: [(object) => ({ r: { type: 'array', items: { type: 'object', ...object } } }), (p) => ({ r: [{ p }] })],
};

for (const [place, [declare, fill]] of Object.entries(PLACES))
  for (const [order, state] of Object.entries(PIECES))
    for (const [where, write] of Object.entries(WRITTEN))
      for (const [said, piece] of Object.entries(SAID))
        for (const [name, [structure, given]] of Object.entries(STRUCTURES)) {
          const turn = (a) => ({ set: [['a'], a] });
          console.log(
            JSON.stringify({
              name: `structure-beside-a-type/${place}/${order}/${where}/${said}/${name}`,
              schema: { type: 'object', properties: { a: NUMBER, ...declare(state(write(structure), piece)) }, $defs: { T: structure } },
              initial: { a: 1, ...fill(given) },
              steps: [turn(0), turn(1), { overwrite: { a: 1, ...fill(given) } }, turn(0), { merge: { a: 1, ...fill(6) } }, turn(0), { merge: fill(given) }, turn(1), turn(0)],
            }),
          );
        }
