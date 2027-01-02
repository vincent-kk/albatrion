/**
 * Print the forms of the origin `rules-behind-a-value`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/rules-behind-a-value.mjs`. A field that can show names gets a value of another kind, and a name of it
 * has a rule. The rule runs while the address shows the names, which depends on what the address showed before the step and not on what
 * waits there. The table keeps the full product.
 *
 * place        where the field is; a row moves at the end, because another one is inserted before it
 * condition    `own` stands on the names of the field, so the field is hidden without it; `piece` stands around them
 * beside       the declaration that applies all the time
 * rule         what the name `x` has: a formula, a handler that notes its run in `q`, a default, or nothing
 * kept         what the form opens with at the field
 * given        what comes: nothing, or a value from the input or from a handler
 * turn         who turns the condition on: the input with the value, the handler with the value, or a second handler a wave later
 */
const N = { type: 'number' };
const RULES = {
  formula: { ...N, controls: { derived: '/c + 3' } },
  handler: N,
  default: { ...N, default: 8 },
  none: N,
};
const BESIDE = {
  'rows of numbers': { items: N },
  'text or object': { type: ['string', 'object'] },
  'object or list': { type: ['object', 'array'] },
};
const KEPT = { nothing: undefined, '[7]': [7], 'text 7': '7', '{x: 1}': { x: 1 } };
const GIVEN = {
  nothing: undefined,
  '[5]': { give: [5] },
  '[7]': { give: [7] },
  'a text': 'v',
  'an object': { give: { x: 2, z: 3 } },
  'a position': ['/0', 9],
  'a name': ['/x', 9],
};
const TURNS = ['input', 'handler', 'later handler'];
const PLACES = {
  root: ['/p', (fields, allOf) => ({ ...fields, allOf }), (value) => value, '#'],
  row: [
    '/r/0/p',
    ({ properties }, allOf) => ({ properties: { ...properties, r: { type: 'array', items: { type: 'object', allOf } } } }),
    (value) => ({ r: [value] }),
    '#/properties/r/items',
  ],
};

for (const [place, [path, lay, hold, at]] of Object.entries(PLACES))
  for (const condition of ['own', 'piece'])
    for (const [beside, other] of Object.entries(BESIDE))
      for (const [rule, x] of Object.entries(RULES))
        for (const [kept, old] of Object.entries(KEPT))
          for (const [given, value] of Object.entries(GIVEN))
            for (const turn of TURNS) {
              // The input gives a whole value, and nothing tells the turns apart without one.
              const isPart = Array.isArray(value);
              if (turn === 'input' && isPart) continue;
              const controls = { controls: { active: '/b === 1' } };
              const names = { properties: { x } };
              const piece =
                condition === 'own' ? { properties: { p: { ...names, ...controls } } } : { ...controls, properties: { p: names } };
              const numbers = Object.fromEntries(['b', 'c', 'q', 'u', 'w'].map((name) => [name, N]));
              const write = value === undefined ? {} : isPart ? { [path + value[0]]: value[1] } : { [path]: value };
              const brought = value === undefined ? {} : hold({ p: value?.give ?? value });
              const first =
                turn === 'input' ? { merge: { b: 1, ...brought } } : { merge: { u: 1 } };
              const opened = turn === 'handler' ? { '/b': 1, ...write } : { ...write, '/w': 1 };
              console.log(
                JSON.stringify({
                  name: ['rules-behind-a-value', place, condition, beside, rule, kept, given, turn].join('/'),
                  schema: { type: 'object', ...lay({ properties: numbers }, [{ properties: { p: other } }, piece]) },
                  initial: { b: 0, c: 1, ...hold(old === undefined ? {} : { p: old }) },
                  steps: [
                    first,
                    { set: ['c', 2] },
                    ...(place === 'row' ? [{ insert: ['r', 0, { p: [6] }] }] : []),
                    { set: ['b', 0] },
                    { set: ['b', 1] },
                  ],
                  inject: {
                    ...(turn !== 'input' && { '#/properties/u': [{ when: 1, write: opened }] }),
                    ...(turn === 'later handler' && { '#/properties/w': [{ when: 1, write: { '/b': 1 } }] }),
                    ...(rule === 'handler' && { [`${at}/allOf/1/properties/p/properties/x`]: [{ write: { '/q': 1 } }] }),
                  },
                }),
              );
            }
