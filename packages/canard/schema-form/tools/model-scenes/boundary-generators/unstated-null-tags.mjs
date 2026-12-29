/**
 * Print the forms of `unstated-null-tags` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/unstated-null-tags.mjs`. Nothing is drawn.
 *
 * No host states the type of the tag. One branch takes null and another a value, so the tag is a field of that value's kind that
 * takes null as well. The names list the keyword, where the object stands, the kind of the value and how the tags are written.
 */
const NUMBER = { type: 'number' };
const VALUES = { number: 1, string: 's', boolean: true };
const TAGS = {
  const: (value) => [{ const: null }, { const: value }],
  typed: (value) => [{ type: 'null', const: null }, { type: typeof value, const: value }],
  'null last': (value) => [{ const: value }, { const: null }],
  enum: (value) => [{ enum: [null] }, { enum: [value] }],
  'one nullable': (value) => [{ const: null }, { type: [typeof value, 'null'], const: value }],
};
const PLACES = {
  root: [(object) => object, (object) => object, []],
  row: [(object) => ({ type: 'object', properties: { r: { type: 'array', items: object } } }), (object) => ({ r: [object] }), ['r', 0]],
};

for (const keyword of ['oneOf', 'anyOf'])
  for (const [place, [declare, fill, address]] of Object.entries(PLACES))
    for (const [type, value] of Object.entries(VALUES))
      for (const [tags, write] of Object.entries(TAGS)) {
        const [first, second] = write(value);
        const inputs = [{ kind: null }, { kind: value }, {}, { kind: null }, { kind: value }].map(fill);
        const set = (tag) => ({ set: [[...address, 'kind'], tag] });
        console.log(
          JSON.stringify({
            name: `unstated-null-tags/${keyword}/${place}/${type}/${tags}`,
            schema: declare({
              type: 'object',
              controls: { discriminator: 'kind' },
              [keyword]: [
                { properties: { kind: first, x: { ...NUMBER, default: 9 } } },
                { properties: { kind: second, z: { ...NUMBER, default: 6 } } },
              ],
            }),
            initial: inputs[0],
            steps: [...inputs.slice(1).map((overwrite) => ({ overwrite })), set(null), set(value), set(null)],
          }),
        );
      }
