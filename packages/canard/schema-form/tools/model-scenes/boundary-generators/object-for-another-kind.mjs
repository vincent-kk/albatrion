/**
 * Print the forms of `object-for-another-kind` of the boundary table, one JSON object a line, without the answers of the model:
 * `node object-for-another-kind.mjs`. An input puts an object where the field `k` had another value, and a condition reads below it.
 *
 * declarations  names with a type, names that also take null, names without a type, or names beside rows
 * former        null, a number, a list, an object without a key, or nothing
 * below         a number, null, a text that converts, a text that does not, an empty text, an object, or a key of the object itself, each in
 *               the field `e` or one object deeper
 * reader        whether the address is there, its value, the object above it, or the number below it
 * input         merged or overwritten
 *
 * The field that the condition brings has a default, and a handler counts how often it shows. The object is divided as when the form opens
 * with this value, from the first condition on: what a field cannot read is no key of the object, so nothing may turn on for it.
 */
const N = { type: 'number' };
const KEPT = {
  number: { f: 1 },
  null: { f: null },
  converts: { f: '7' },
  text: { f: 'seven' },
  'empty text': { f: '' },
  object: { f: {} },
  'own key': { g: 1 },
};
const DECLARED = {
  typed: (names) => [{ type: 'object', ...names }],
  nullable: (names) => [{ type: ['object', 'null'], ...names }],
  untyped: (names) => [names],
  'beside rows': (names) => [names, { items: N }],
};
const FORMER = {
  null: null,
  number: 3,
  list: [1],
  'empty object': {},
  nothing: undefined,
};
const READERS = {
  'is there': (at) => `${at} !== undefined`,
  'is seven': (at) => `${at}/f === 7`,
  'number is there': (at) => `${at}/f !== undefined`,
  'key is there': (at) => `${at}/g !== undefined`,
  'object above': () => '/k !== undefined',
};

for (const [declared, declare] of Object.entries(DECLARED))
  for (const depth of ['field', 'deeper'])
    for (const [former, before] of Object.entries(FORMER))
      for (const [held, value] of Object.entries(KEPT))
        for (const [reader, read] of Object.entries(READERS))
          for (const input of ['merge', 'overwrite']) {
            const inner = { type: 'object', properties: { f: N } };
            const isDeep = depth === 'deeper';
            const names = {
              properties: {
                e: isDeep
                  ? { type: 'object', properties: { d: inner } }
                  : inner,
              },
            };
            const k = { e: isDeep ? { d: value } : value };
            console.log(
              JSON.stringify({
                name: `object-for-another-kind/${declared}/${depth}/${former}/${held}/${reader}/${input}`,
                schema: {
                  type: 'object',
                  properties: {
                    seen: N,
                    z: {
                      ...N,
                      default: 5,
                      controls: { active: read(isDeep ? '/k/e/d' : '/k/e') },
                    },
                  },
                  allOf: declare(names).map((p) => ({ properties: { k: p } })),
                },
                initial: before === undefined ? {} : { k: before },
                inject: {
                  '#/properties/z': [
                    { when: 5, write: { '/seen': { add: 5 } } },
                  ],
                },
                steps: [
                  { [input]: { k } },
                  { [input]: { k: before ?? null } },
                  { [input]: { k } },
                ],
              }),
            );
          }
