/**
 * Print the forms of `part-beside-a-branch` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/part-beside-a-branch.mjs`. Nothing is drawn.
 *
 * One schema is a part of a field and also stands in an open branch of it. That is no recursion, so the field is what it is with
 * the schema written out at both places. The names list the keyword of the branch, what the schema says, whether the branch or the
 * part is written first, and how the schema is spelled.
 */
const NUMBER = { type: 'number' };
const closed = (piece) => ({ allOf: [{ ...piece, controls: { active: '/c === 1' } }] });
const SAID = {
  fields: [{ properties: { x: NUMBER } }, { x: 2 }],
  'a literal field': [{ properties: { t: { const: 'v' } } }, { t: 'v' }],
  rows: [{ items: NUMBER }, [2]],
  'a closed number': [closed(NUMBER), 2],
  'a closed text': [closed({ type: 'string' }), 't'],
  'closed fields': [closed({ properties: { x: NUMBER } }), { x: 2 }],
};
const SPELLINGS = {
  'by a reference': [{ $ref: '#/$defs/B' }, (B) => ({ $defs: { B } })],
  'written out': [undefined, () => ({})],
};
const turn = (c) => ({ set: [['c'], c] });

for (const keyword of ['anyOf', 'oneOf'])
  for (const [said, [schema, given]] of Object.entries(SAID))
    for (const order of ['branch first', 'part first'])
      for (const [spelling, [reference = schema, define]] of Object.entries(SPELLINGS)) {
        const parts = [{ [keyword]: [reference] }, reference];
        console.log(
          JSON.stringify({
            name: `part-beside-a-branch/${keyword}/${said}/${order}/${spelling}`,
            schema: {
              type: 'object',
              ...define(schema),
              properties: { c: NUMBER, p: { allOf: order === 'branch first' ? parts : parts.reverse() } },
            },
            initial: { p: given },
            steps: [turn(1), turn(0), { overwrite: { c: 1, p: given } }, turn(0)],
          }),
        );
      }
