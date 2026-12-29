/**
 * Print the forms of `beside-a-reference` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/beside-a-reference.mjs`. Two or three pieces bring one definition to the
 * items of a list, some with a default or a title beside the reference. The default beside a reference wins over that of
 * its target, and which reference comes last depends on the pieces that apply. Each input adds an item without a value.
 */
const N = { type: 'number' };
const refer = (name, beside = {}) => ({ $ref: '#/$defs/' + name, ...beside });
const when = (active, schema) => ({ ...schema, controls: { active } });
const USES = {
  plain: refer('S'),
  default: refer('S', { default: 9 }),
  other: refer('S', { default: 8 }),
  title: refer('S', { title: 't' }),
  chain: refer('B'),
};
/** Where the definition is used, the value the list starts with, and its address. */
const PLACES = {
  row: [(item) => ({ type: 'array', items: item }), [], 'p'],
  tuple: [
    (item) => ({ type: 'array', prefixItems: [item, item], items: item }),
    [],
    'p',
  ],
  nested: [
    (item) => ({
      type: 'array',
      items: {
        type: 'object',
        properties: { q: { type: 'array', items: item } },
      },
    }),
    [{ q: [] }],
    ['p', 0, 'q'],
  ],
};
for (const [place, [wrap, value, list]] of Object.entries(PLACES))
  for (const [first, one] of Object.entries(USES))
    for (const [second, two] of Object.entries(USES))
      for (const third of ['none', 'plain', 'default'])
        for (const own of [5, undefined]) {
          if (first === second && third === 'none') continue;
          const bring = (condition, use) =>
            when(`./${condition} === 1`, { properties: { p: wrap(use) } });
          console.log(
            JSON.stringify({
              name: [
                'beside-a-reference',
                place,
                first,
                second,
                third,
                own ?? 'no',
              ].join('/'),
              schema: {
                type: 'object',
                properties: { a: N, b: N, c: N },
                allOf: [
                  bring('a', one),
                  bring('b', two),
                  ...(third === 'none' ? [] : [bring('c', USES[third])]),
                ],
                $defs: {
                  S: { ...N, ...(own && { default: own }) },
                  B: refer('S'),
                },
              },
              initial: { a: 1, b: 0, c: 0, p: value },
              steps: [
                { push: [list] },
                { merge: { a: 0, b: 1 } },
                { push: [list] },
                { merge: { a: 1, b: 1 } },
                { push: [list] },
                { merge: { b: 0, c: 1 } },
                { push: [list] },
              ],
            }),
          );
        }
