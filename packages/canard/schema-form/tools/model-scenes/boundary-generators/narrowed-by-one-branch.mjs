/**
 * Print the forms of `narrowed-by-one-branch` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/narrowed-by-one-branch.mjs`. Nothing is drawn.
 *
 * Two branches give the field `p`. `W` has a type or fields behind a condition. One branch brings `W` alone, so `W` gives `p` its
 * kinds there. The other one brings it beside null, so it only narrows there. The model tells the values and not which kind of
 * node shows them; `kindsByWay.test.ts` compares the kinds with the form written out. The names list what `W` holds, how the
 * branches are chosen, which one comes first, and what is loaded.
 */
const NUMBER = { type: 'number' };
const refer = (name) => ({ $ref: `#/$defs/${name}` });
const when = (active, piece) => ({ ...piece, controls: { active } });
const HELD = {
  fields: { properties: { k: NUMBER } },
  'an object': { type: 'object', properties: { k: { ...NUMBER, default: 3 } } },
  'a number': NUMBER,
  rows: { items: NUMBER },
};
const BRANCHES = {
  alone: refer('W'),
  'beside null': { allOf: [when('/d === 1', { allOf: [refer('N'), refer('W')] })] },
};
const CHOICES = {
  'by a tag': (named) => ({
    controls: { discriminator: 'kind' },
    oneOf: named.map(([name, p]) => ({ properties: { kind: { const: name }, p } })),
  }),
  'by two conditions': (named) => ({ allOf: named.map(([name, p]) => when(`/kind === '${name}'`, { properties: { p } })) }),
};
const LOADS = { nothing: undefined, null: null, 'a number': 5, 'an object': { k: 1 }, 'a list': [1] };
const names = Object.keys(BRANCHES);
for (const [held, K] of Object.entries(HELD))
  for (const [choice, choose] of Object.entries(CHOICES))
    for (const order of [names, [...names].reverse()])
      for (const [given, p] of Object.entries(LOADS))
        console.log(
          JSON.stringify({
            name: `narrowed-by-one-branch/${held}/${choice}/${order[0]} first/${given}`,
            schema: {
              type: 'object',
              properties: { c: NUMBER, d: NUMBER, ...(choice === 'by two conditions' && { kind: { type: 'string' } }) },
              ...choose(order.map((name) => [name, BRANCHES[name]])),
              $defs: { K, N: { type: 'null' }, W: { allOf: [when('/c === 1', refer('K'))] } },
            },
            initial: { kind: 'beside null', ...(p !== undefined && { p }) },
            steps: [{ set: ['c', 1] }, { set: ['kind', 'alone'] }, { set: ['c', 0] }, { set: ['kind', 'beside null'] }, { set: ['d', 1] }],
          }),
        );
