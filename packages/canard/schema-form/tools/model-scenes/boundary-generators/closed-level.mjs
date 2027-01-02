/**
 * Print the forms of `closed-level` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/closed-level.mjs`. An address shows one of two definitions by a condition.
 * The input that shows D also writes a level of D that never opened, because the other definition was live: there the name
 * of the level is a list, a number or absent.
 */
const N = { type: 'number' };
const refer = (name) => ({ $ref: '#/$defs/' + name });
const when = (active, schema) => ({ ...schema, controls: { active } });
/** What the definition that is live first says about the name of the level, and a value it holds there. */
const OTHERS = {
  array: [{ type: 'array', items: N }, [3]],
  'recursive array': [{ type: 'array', items: refer('E') }, [{ g: 1 }]],
  number: [N, 4],
  absent: [undefined, undefined],
};
const written = { g: 2, x: 7 };
const STEPS = {
  merge: [{ merge: { b: 1, p: { n: written } } }],
  overwrite: [{ overwrite: { b: 1, p: { g: 1, n: written } } }],
  set: [{ merge: { p: { n: written } } }, { set: ['b', 1] }],
};
for (const [other, [schema, held]] of Object.entries(OTHERS))
  for (const self of ['recursion', 'finite'])
    for (const condition of ['piece', 'own'])
      for (const before of ['no value', 'value'])
        for (const [how, steps] of Object.entries(STEPS)) {
          const level = refer(self === 'recursion' ? 'D' : 'F');
          console.log(
            JSON.stringify({
              name: ['closed-level', other, self, condition, before, how].join(
                '/',
              ),
              schema: {
                type: 'object',
                properties: { b: N },
                allOf: [
                  when('./b === 1', { properties: { p: refer('D') } }),
                  when('./b !== 1', { properties: { p: refer('E') } }),
                ],
                $defs: {
                  D: {
                    type: 'object',
                    properties: {
                      x: N,
                      g: N,
                      ...(condition === 'own' && {
                        n: when('../g === 1', level),
                      }),
                    },
                    ...(condition === 'piece' && {
                      allOf: [when('./g === 1', { properties: { n: level } })],
                    }),
                  },
                  E: {
                    type: 'object',
                    properties: { g: N, ...(schema && { n: schema }) },
                  },
                  F: { type: 'object', properties: { x: N, g: N } },
                },
              },
              initial: {
                b: 0,
                p: { g: 1, ...(before === 'value' && held && { n: held }) },
              },
              steps,
            }),
          );
        }
