/**
 * Print the forms of the origin `small-shapes`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/small-shapes.mjs [root|object|row]`. Two declarations of one field, each alone, under its
 * own condition or in a piece under one, and a short history. These are all 153,664 combinations at each place; the table keeps a third of
 * the 1,459 that found a defect and every 400th of the others. Ask for all of them when the places, the entries or the proposals of a wave
 * change.
 *
 * first, second   what declares the field
 * condition       `own` stands on the field, `piece` around it, `none` nowhere; at least one declaration has one
 * initial         what the form opens with at the field
 * history         the conditions turn alone, with an input, or with a handler that writes the field or a part of it, which a condition can hide
 */
const N = { type: 'number' };
const NAMED = { properties: { y: N } };
const DECLARATIONS = {
  number: N,
  text: { type: 'string' },
  items: { items: N },
  rows: { items: NAMED },
  tuple: { prefixItems: [N] },
  names: { properties: { x: N } },
  default: { properties: { x: { ...N, default: 8 } } },
  object: { type: 'object' },
  array: { type: 'array' },
  'text or object': { type: ['string', 'object'] },
  'number or array': { type: ['number', 'array'] },
  'object or null': { type: ['object', 'null'] },
  deep: { properties: { x: NAMED } },
  inner: { type: 'object', properties: { x: { ...N, controls: { active: '/c === 1' } } } },
};
const CONDITIONS = ['own', 'piece', 'none'];
const INITIAL = { 5: 5, 'text 7': '7', '[1]': [1], '[{y}]': [{ y: 1 }], '{x}': { x: 1 }, null: null, nothing: undefined };
const OBJECT = (properties, more) => ({ type: 'object', properties, ...more });
const PLACES = {
  root: ['/p', (allOf) => [{}, { allOf }], (value) => value],
  object: ['/o/p', (allOf) => [{ o: { type: 'object', allOf } }, {}], (value) => ({ o: value })],
  row: ['/r/0/p', (allOf) => [{ r: { type: 'array', items: { type: 'object', allOf } } }, {}], (value) => ({ r: [value] })],
};
const set = (name, value) => ({ set: [name, value] });
const TURNS = [set('a', 0), { merge: { a: 1, b: 0 } }];
const WRITTEN = [{ merge: { u: 1, w: 1 } }, ...TURNS];

/** The histories at an address: the handler's write if there is one, the steps, and what the conditions start and turn to. */
const listHistories = (path, hold) => ({
  'the conditions turn': { steps: [set('a', 1), set('b', 1), set('a', 0), set('b', 0)] },
  ...Object.fromEntries(
    Object.entries({ 5: 5, '[2]': [2], '{x}': { x: 2 }, null: null }).map(([name, value]) => [
      `an input of ${name}`,
      { steps: [{ merge: { ...hold({ p: value }), a: 1, b: 1 } }, ...TURNS] },
    ]),
  ),
  ...Object.fromEntries(
    Object.entries({ 5: 5, '[2]': { give: [2] }, '{x}': { give: { x: 2 } }, nothing: { clear: 1 } }).map(([name, value]) => [
      `a handler gives ${name}`,
      { write: { [path]: value }, steps: WRITTEN },
    ]),
  ),
  'a handler writes a name': { write: { [`${path}/x`]: 9 }, steps: WRITTEN, isTurned: true },
  'a handler writes a position': { write: { [`${path}/0`]: 9 }, steps: WRITTEN },
  'a handler gives an object anew': { write: { [path]: { give: null }, [`${path}/x`]: 9 }, steps: WRITTEN, isTurned: true },
  'a handler gives {x} before': { write: { [path]: { give: { x: 2 } } }, steps: [set('u', 1), set('a', 1), set('b', 1), set('a', 0)] },
  'a handler gives [2] before': { write: { [path]: { give: [2] } }, steps: [set('u', 1), set('b', 1), set('a', 1), set('b', 0)] },
});

const declare = (shape, condition, name) => {
  const controls = { controls: { active: `/${name} === 1` } };
  if (condition === 'own') return { properties: { p: { ...shape, ...controls } } };
  return { properties: { p: shape }, ...(condition === 'piece' && controls) };
};

const [wanted] = process.argv.slice(2);
for (const [place, [path, lay, hold]] of Object.entries(PLACES)) {
  if (wanted && place !== wanted) continue;
  for (const [first, one] of Object.entries(DECLARATIONS))
    for (const [second, other] of Object.entries(DECLARATIONS))
      for (const before of CONDITIONS)
        for (const after of CONDITIONS) {
          if (before === 'none' && after === 'none') continue;
          const [around, beside] = lay([declare(one, before, 'a'), declare(other, after, 'b')]);
          const schema = OBJECT({ a: N, b: N, c: N, u: N, w: N, ...around }, beside);
          for (const [initial, value] of Object.entries(INITIAL))
            for (const [history, { write, steps, isTurned }] of Object.entries(listHistories(path, hold)))
              console.log(
                JSON.stringify({
                  name: ['small-shapes', place, first, before, second, after, initial, history].join('/'),
                  schema,
                  initial: { a: isTurned ? 1 : 0, b: 0, c: 1, ...hold(value === undefined ? {} : { p: value }) },
                  steps,
                  inject: write
                    ? {
                        '#/properties/u': [{ when: 1, write }],
                        '#/properties/w': [{ when: 1, write: { '/a': isTurned ? 0 : 1, '/b': 1 } }],
                      }
                    : {},
                }),
              );
        }
}
