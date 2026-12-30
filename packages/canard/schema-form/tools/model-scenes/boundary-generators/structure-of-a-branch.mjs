/**
 * Print the forms of `structure-of-a-branch` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/structure-of-a-branch.mjs`. Nothing is drawn.
 *
 * Only a branch without a condition tells what a field without a type is, and it tells it by `properties`, `items` or
 * `prefixItems`. A piece with a condition can state a type or a literal there too, which counts only while it applies. The names
 * list where the field stands, the keyword of the branch, where the keyword is written, what the branch states, what the piece
 * states and where, and what stands beside the branch.
 */
const NUMBER = { type: 'number' };
const STRUCTURES = {
  properties: [{ properties: { x: { ...NUMBER, default: 9 } } }, 'object', { x: 1 }],
  items: [{ items: NUMBER }, 'array', [4]],
  prefixItems: [{ prefixItems: [{ ...NUMBER, default: 9 }] }, 'array', [4, 5]],
};
const PIECES = {
  'no piece': () => undefined,
  'null alone': () => ({ type: 'null' }),
  'a number': () => NUMBER,
  'a literal': () => ({ const: 5 }),
  'its own type': (type) => ({ type }),
};
const chosen = (piece) => ({ ...piece, controls: { active: '/g === 1' } });
const HOLDERS = {
  'on the field': (said) => said,
  'in an allOf': (said) => ({ allOf: [said] }),
  'in a target': (said, $defs) => (($defs.T = said), { $ref: '#/$defs/T' }),
};
/** What stands beside the branch: another one, or a literal on the field. */
const BESIDE = {
  nothing: [[], {}],
  'another structure': [[], {}],
  'null alone': [[{ type: 'null' }], {}],
  'a literal': [[], { enum: [6] }],
};
const PLACES = {
  property: [(p) => ({ p }), ['p'], (p) => p],
  row: [(p) => ({ r: { type: 'array', items: { type: 'object', properties: { p } } } }), ['r', 0, 'p'], (p) => ({ r: [p] })],
  recursion: [
    (p, $defs) => (($defs.N = { type: ['object', 'null'], properties: { p, next: { $ref: '#/$defs/N' } } }), { n: { $ref: '#/$defs/N' } }),
    ['n', 'next', 'p'],
    (p) => ({ n: { next: { next: null, ...p } } }),
  ],
};

for (const [place, [declare, address, fill]] of Object.entries(PLACES))
  for (const keyword of place === 'property' ? ['anyOf', 'oneOf'] : ['anyOf'])
    for (const [holder, hold] of Object.entries(HOLDERS))
      for (const [structureName, [structure, type, given]] of Object.entries(STRUCTURES))
        for (const [pieceName, state] of Object.entries(PIECES))
          for (const where of pieceName === 'no piece' ? ['nowhere'] : ['in the branch', 'beside the branch'])
            for (const [besideName, [branches, own]] of Object.entries(BESIDE)) {
              const $defs = {};
              const piece = state(type);
              const branch = { ...structure, ...(where === 'in the branch' && { allOf: [chosen(piece)] }) };
              // The other structure is of the same kind, because an object beside a list has to state its type.
              const others = besideName === 'another structure' ? [type === 'object' ? { properties: { y: NUMBER } } : { items: NUMBER }] : branches;
              const said = hold({ [keyword]: [branch, ...others] }, $defs);
              const pieces = [...(said.allOf ?? []), ...(where === 'beside the branch' ? [chosen(piece)] : [])];
              const p = { ...own, ...said, ...(pieces.length && { allOf: pieces }) };
              // The model takes an object only as a part of a larger value.
              const set = (value) => (typeof value === 'object' && value !== null && !Array.isArray(value) ? { merge: fill({ p: value }) } : { set: [address, value] });
              const turn = (g) => ({ set: [['g'], g] });
              const properties = { g: NUMBER, ...declare(p, $defs) };
              console.log(
                JSON.stringify({
                  name: `structure-of-a-branch/${place}/${keyword}/${holder}/${structureName}/${pieceName}/${where}/${besideName}`,
                  schema: { type: 'object', properties, $defs },
                  initial: { g: 0, ...fill({ p: given }) },
                  steps: [
                    turn(1),
                    turn(0),
                    ...[6, null, { x: 3, z: 4 }, [7]].flatMap((value) => [set(value), turn(1), turn(0)]),
                    { overwrite: { g: 1, ...fill({}) } },
                    turn(0),
                    { overwrite: { g: 1, ...fill({ p: given }) } },
                    turn(0),
                  ],
                }),
              );
            }
