/**
 * Print the forms of the origin `closed-above`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/closed-above.mjs`. A field holds a null that a piece keeps from showing. The
 * piece ends, the null shows and closes everything below it, and in the same step a field deeper down appears or is written.
 * What it brings may not make an object where the null is. Every combination of the axes is here.
 *
 * writer    what brings a value below the null: a default, a formula or a handler of the field that appears, a formula of a
 *           field beside it, a handler of the form, or a default of an object that appears
 * between   how many objects lie between the null and the field
 * place     where the null is: at the root, in an object, or in a row
 * held      what the field above holds: null, an object, or nothing
 * order     the field appears as the null shows, or it showed before, or always
 * inputs    the piece alone changes, or one input brings the piece and a value
 */
const N = { type: 'number' };
const O = (properties, more) => ({ type: 'object', properties, ...more });
const at = (mode) => ({ controls: { active: `/mode === ${mode}` } });
const formula = { derived: '/mode + 7' };
const withFormula = (shown) => ({
  controls: { ...shown.controls, ...formula },
});

const WRITERS = {
  'a default': (shown) => ({ x: { ...N, default: 7, ...shown } }),
  'a formula': (shown) => ({ x: { ...N, ...withFormula(shown) } }),
  'a handler': (shown) => ({ x: { ...N, default: 7, ...shown }, h: N }),
  'a formula beside it': (shown) => ({
    x: { ...N, ...shown },
    h: { ...N, controls: formula },
  }),
  'a handler of the form': (shown) => ({ x: { ...N, ...shown }, h: N }),
  'an object with a default': (shown) => ({
    x: O({ w: { ...N, default: 4 } }, { default: {}, ...shown }),
  }),
};
const PLACES = {
  'at the root': (p) => [{ p }, (v) => ({ p: v }), '#/properties/p', '/p'],
  'in an object': (p) => [
    { o: O({ p, k: N }) },
    (v) => ({ o: { p: v, k: 1 } }),
    '#/properties/o/properties/p',
    '/o/p',
  ],
  'in a row': (p) => [
    { l: { type: 'array', items: O({ p, k: N }) } },
    (v) => ({ l: [{ p: v, k: 1 }] }),
    '#/properties/l/items/properties/p',
    '/l/0/p',
  ],
};
const HELD = { null: null, 'an object': { k: 2 }, nothing: undefined };
const ORDERS = { 'as it shows': at(1), before: at(0), always: {} };
const nest = (levels, value) =>
  levels ? { y: nest(levels - 1, value) } : value;
const INPUTS = {
  alone: () => [
    { set: ['mode', 1] },
    { set: ['mode', 0] },
    { set: ['mode', 1] },
  ],
  'with a value': (hold, between) => [
    { merge: { mode: 1, ...hold(null) } },
    { merge: { mode: 0, ...hold(nest(between, { k: 3 })) } },
    { merge: { mode: 1, ...hold(null) } },
    { merge: hold({}) },
  ],
};

for (const [writer, write] of Object.entries(WRITERS))
  for (const between of [0, 1, 2, 3])
    for (const [place, put] of Object.entries(PLACES))
      for (const [held, value] of Object.entries(HELD))
        for (const [order, shown] of Object.entries(ORDERS))
          for (const [inputs, list] of Object.entries(INPUTS)) {
            let inner = write(shown);
            for (let level = 0; level < between; level++)
              inner = { y: O(inner) };
            const p = O(inner, {
              type: ['object', 'null'],
              allOf: [{ type: 'object', ...at(0) }],
            });
            const [properties, hold, pointer, address] = put(p);
            const target = {
              write: { [`${address}${'/y'.repeat(between)}/h`]: 9 },
            };
            const inject = {
              'a handler': {
                [`${pointer}${'/properties/y'.repeat(between)}/properties/x`]: [
                  target,
                ],
              },
              'a handler of the form': { '#/properties/mode': [target] },
            };
            // A handler names a row by its address, and the rows of these forms do not move.
            console.log(
              JSON.stringify({
                name: `closed-above/${writer}/${between} between/${place}/${held}/${order}/${inputs}`,
                schema: O({ mode: N, ...properties }),
                inject: inject[writer] ?? {},
                initial: { mode: 0, ...hold(value) },
                steps: list(hold, between),
              }),
            );
          }
