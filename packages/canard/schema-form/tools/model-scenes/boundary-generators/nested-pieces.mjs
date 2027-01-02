/**
 * Print the forms of `nested-pieces` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/nested-pieces.mjs`. Nothing is drawn.
 *
 * A branch without a condition states no type itself; only pieces with a condition inside it do. The field takes every value
 * while the branch takes one, and the type of a piece reads it while the piece applies. The names list where the field stands, the
 * keyword of the open branch, and what holds the pieces in it.
 */
const NUMBER = { type: 'number' };
const STRING = { type: 'string' };
const VALUES = ['5', 5, 'abc', null, true];
const PLACES = {
  field: [(p) => ({ p }), ['p'], (p) => ({ p }), '../a'],
  row: [(p) => ({ r: { type: 'array', items: p } }), ['r', 0], (p) => ({ r: [p] }), '/a'],
};

for (const [place, [declare, address, fill, path]] of Object.entries(PLACES)) {
  const when = (schema, value) => ({ ...schema, controls: { active: `${path} === ${value}` } });
  /** Each gives the field and the definitions it refers to. */
  const forms = { 'allOf/oneOf': [{ allOf: [{ oneOf: [when(NUMBER, 1)] }] }], 'allOf/allOf': [{ allOf: [{ allOf: [when(NUMBER, 1)] }] }] };
  for (const outer of ['oneOf', 'anyOf'])
    for (const inner of ['oneOf', 'anyOf', 'allOf']) {
      const one = { [inner]: [when(NUMBER, 1)] };
      forms[`${outer}/${inner}`] = [{ [outer]: [one] }];
      forms[`${outer}/${inner}, two types`] = [{ [outer]: [{ [inner]: [when(NUMBER, 1), when(STRING, 2)] }] }];
      forms[`${outer}/${inner}, beside a text`] = [{ [outer]: [STRING, one] }];
      forms[`${outer}/${inner}, a reference`] = [{ [outer]: [{ [inner]: [{ $ref: '#/$defs/D' }] }] }, { D: when(NUMBER, 1) }];
      forms[`${outer}/${inner}, deeper`] = [{ [outer]: [{ oneOf: [one] }] }];
    }
  for (const [name, [field, $defs = {}]] of Object.entries(forms))
    console.log(
      JSON.stringify({
        name: `nested-pieces/${place}/${name}`,
        schema: { type: 'object', properties: { a: NUMBER, ...declare(field) }, $defs },
        initial: { a: 0, ...fill(VALUES[0]) },
        steps: VALUES.flatMap((value) => [
          { overwrite: { a: 0, ...fill(value) } },
          { set: [['a'], 1] },
          { set: [['a'], 0] },
          { set: [address, value] },
          { set: [['a'], 2] },
        ]),
      }),
    );
}
