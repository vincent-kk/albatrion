/**
 * Print the forms of `kinds-by-condition` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/kinds-by-condition.mjs`. Nothing is drawn.
 *
 * Two pieces with a condition bring one field and neither gives it a type of its own: one has a container by its structure, the
 * other an open branch whose piece has a condition again. The kind of the field is that of the declaration that applies, whichever
 * is written first. The names list the keyword of the branch, the type in it, the structure of the container, the piece that is
 * written first, and whether the form is loaded with a value for the field. A list beside `properties` and an object beside `items`
 * are left out: which node such a field has is not decided yet.
 */
const NUMBER = { type: 'number' };
const TYPES = {
  null: [{ type: 'null' }, null],
  number: [NUMBER, 5],
  text: [{ type: 'string' }, 't'],
  boolean: [{ type: 'boolean' }, true],
  list: [{ type: 'array', items: NUMBER }, [4], 'rows'],
  object: [{ type: 'object', properties: { x: NUMBER } }, { x: 1 }, 'fields'],
};
const STRUCTURES = { fields: { properties: {} }, rows: { items: NUMBER } };
const when = (name, piece) => ({ ...piece, controls: { active: `/${name} === 1` } });
const turn = (name, value) => ({ set: [[name], value] });

for (const keyword of ['oneOf', 'anyOf'])
  for (const [said, [type, given, only]] of Object.entries(TYPES))
    for (const [structure, container] of Object.entries(STRUCTURES)) {
      if (only && only !== structure) continue;
      for (const first of ['container', 'branch'])
        for (const loaded of ['empty', 'given']) {
          const piece = { allOf: [when('c', type)] };
          const pieces = [
            when('a', { properties: { p: { ...piece, ...container } } }),
            when('b', { properties: { p: { [keyword]: [piece] } } }),
          ];
          console.log(
            JSON.stringify({
              name: `kinds-by-condition/${keyword}/${said}/${structure}/${first} first/${loaded}`,
              schema: {
                type: 'object',
                properties: { a: NUMBER, b: NUMBER, c: NUMBER },
                allOf: first === 'container' ? pieces : pieces.reverse(),
              },
              initial: { b: 1, c: 1, ...(loaded === 'given' && { p: given }) },
              steps: [turn('c', 0), turn('a', 1), turn('c', 1), turn('a', 0), turn('b', 0), turn('b', 1)],
            }),
          );
        }
    }
