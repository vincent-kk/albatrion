/**
 * Print the forms of `whole-merges` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/whole-merges.mjs`. Nothing is drawn.
 *
 * An object merged into a field overlays the object the field shows, also where the field is laid out as none and shows it whole.
 * The names list where the field stands, how it is laid out, and what it holds at first.
 */
const NUMBER = { type: 'number' };
/** The fields; each takes the path to `a` from itself. */
const FIELDS = {
  numbers: () => ({ enum: [1, 2] }),
  object: () => ({ properties: { x: NUMBER } }),
  list: () => ({ items: NUMBER }),
  tuple: () => ({ prefixItems: [NUMBER] }),
  'typed under a condition': (a) => ({ items: NUMBER, allOf: [{ type: 'array', controls: { active: `${a} === 1` } }] }),
};
/** What the field holds before the patches. */
const HELD = { object: { x: 3 }, nested: { x: { q: 0 } }, list: [4], text: 'abc', null: null };
/** Patches in turn: objects that add, change and clear names, and values that replace the object. */
const PATCHES = [{}, { y: 1 }, { x: { q: 1 } }, { x: { r: 2 } }, { x: 5 }, { x: null }, 't', { y: 2 }, [4], { x: 6 }, null, { x: 7 }];
const PLACES = {
  field: [(own) => ({ p: own('../a') }), (p) => ({ p })],
  row: [(own) => ({ r: { type: 'array', items: { type: 'object', properties: { p: own('/a') } } } }), (p) => ({ r: [{ p }] })],
  'below an object': [(own) => ({ o: { type: 'object', properties: { p: own('/a') } } }), (p) => ({ o: { p } })],
};

for (const [field, own] of Object.entries(FIELDS))
  for (const [place, [declare, fill]] of Object.entries(PLACES))
    for (const [held, value] of Object.entries(HELD))
      console.log(
        JSON.stringify({
          name: `whole-merges/${place}/${field}/${held}`,
          schema: { type: 'object', properties: { a: NUMBER, ...declare(own) } },
          initial: { a: 0, ...fill(value) },
          steps: [0, 1].flatMap((a) => [
            { set: [['a'], a] },
            { merge: fill(value) },
            ...PATCHES.map((patch) => ({ merge: fill(patch) })),
          ]),
        }),
      );
