/**
 * Print the forms of `null-tags` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/null-tags.mjs`. Nothing is drawn.
 *
 * A host states the types of its tag, and a branch takes null, alone or beside a value. The branch opens for null where the host
 * takes null or states no type, and stays closed where it does not. The names list the keyword of the branches, the type of the tag, how the host
 * says that it takes null, and the tags of the branch. The model reads neither `nullable` nor `integer`, so it gets a list of types
 * and `number` for them, and the engine the authored spelling (`engineSchema`).
 */
const NUMBER = { type: 'number' };
/** A value of each type for the branch with null, and one for the branch beside it. */
const VALUES = { string: ['s', 't'], number: [1, 2], integer: [1, 2], boolean: [true, false] };
/** How the host states its tag: for the engine, and where the model needs another spelling for the model. */
const HOSTS = {
  list: (type) => [{ type: [type, 'null'] }],
  'null first': (type) => [{ type: ['null', type] }],
  nullable: (type) => [{ type, nullable: true }, { type: [type, 'null'] }],
  'no null': (type) => [{ type }],
  'no type': () => [undefined],
};
const TAGS = {
  'const null': () => ({ const: null }),
  'enum null': () => ({ enum: [null] }),
  'enum null and a value': (value) => ({ enum: [null, value] }),
  'enum a value and null': (value) => ({ enum: [value, null] }),
  'const value': (value) => ({ const: value }),
};

for (const keyword of ['oneOf', 'anyOf'])
  for (const [type, [value, other]] of Object.entries(VALUES))
    for (const [host, state] of Object.entries(HOSTS))
      for (const [tag, take] of Object.entries(TAGS)) {
        const write = (kind) => ({
          type: 'object',
          properties: {
            p: {
              type: 'object',
              controls: { discriminator: 'kind' },
              properties: kind ? { kind } : {},
              [keyword]: [
                { type: 'object', properties: { kind: take(value), x: { ...NUMBER, default: 9 } } },
                { type: 'object', properties: { kind: { const: other }, z: { ...NUMBER, default: 6 } } },
              ],
            },
          },
        });
        const [authored] = state(type);
        const asked = state(type === 'integer' ? 'number' : type).at(-1);
        const isTranslated = type === 'integer' || host === 'nullable';
        const inputs = [{ kind: null }, { kind: value }, { kind: other }, {}, { kind: null }].map((p) => ({ p }));
        console.log(
          JSON.stringify({
            name: `null-tags/${keyword}/${type}/${host}/${tag}`,
            schema: write(asked),
            ...(isTranslated && { engineSchema: write(authored) }),
            initial: inputs[0],
            steps: inputs.slice(1).map((overwrite) => ({ overwrite })),
          }),
        );
      }
