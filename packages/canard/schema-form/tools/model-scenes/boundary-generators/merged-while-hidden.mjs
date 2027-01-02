/**
 * Print the forms of `merged-while-hidden` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/merged-while-hidden.mjs`. Nothing is drawn.
 *
 * A type that applies takes no object, and the address keeps one all the same. A merge keeps the keys it does not name, also
 * those that nobody sees now, so the object that shows again has them. The names list the field, what hides its object, what it
 * holds, where it stands, and the inputs. `g` is 1 while the object is hidden and 0 while it is not; `twice in one batch` is in
 * `mergedWhileHidden.test.ts`, because a form of the table takes one input at a time.
 */
const N = { type: 'number' };
const when = (g, schema) => ({ ...schema, controls: { active: `/g === ${g}` } });
const FIELDS = {
  'without a declaration': {},
  'with an enum': { enum: [1, 2] },
  'with a field': { properties: { a: N } },
  'with a field while it shows': { allOf: [when(0, { type: 'object', properties: { a: N } })] },
};
const HIDERS = { 'a number': N, 'a text': { type: 'string' }, 'a list': { type: 'array', items: N }, null: { type: 'null' }, nothing: undefined };
const HELD = { keys: { q: 2 }, 'a key and a field': { a: 1, q: 2 }, 'nested keys': { q: { x: 1, y: 2 } }, 'no object': 5 };
const PLACES = {
  root: [(p) => p, (p) => ({ p }), '/p'],
  'an object': [(own) => ({ properties: { box: { type: 'object', ...own } } }), (p) => ({ box: { p } }), '/box/p'],
  'a row': [(own) => ({ properties: { rows: { type: 'array', items: { type: 'object', ...own } } } }), (p) => ({ rows: [{ p }] }), '/rows/0/p'],
};
const g = (value) => ({ merge: { g: value } });
const INPUTS = {
  'one name': (give) => [{ merge: give({ r: 1 }) }, g(0), g(1), g(0)],
  'nothing at all': (give) => [{ merge: give({}) }, g(0)],
  'a name of its own': (give) => [{ merge: give({ q: 3 }) }, g(0)],
  'a declared name': (give) => [{ merge: give({ a: 4 }) }, g(0), g(1)],
  'inside a key': (give) => [{ merge: give({ q: { y: 5, z: 6 } }) }, g(0)],
  twice: (give) => [{ merge: give({ r: 1 }) }, { merge: give({ s: 2 }) }, g(0)],
  'as it comes back': (give) => [{ merge: { g: 0, ...give({ r: 1 }) } }, g(1), { merge: { g: 0, ...give({ s: 2 }) } }],
  'after a value': (give) => [{ merge: give(7) }, { merge: give({ r: 1 }) }, g(0)],
  'by a handler': () => [{ set: ['w', 1] }, g(0)],
};

for (const [field, own] of Object.entries(FIELDS))
  for (const [hider, type] of Object.entries(HIDERS)) {
    // Without a type anywhere the field has no kind; the piece that hides it is what gives one.
    if (!type && field === 'without a declaration') continue;
    // The engine does not serve these yet: a piece makes the field an object and another one a number, a text or a list, or the
    // field states fields and a piece makes it a list.
    if (field === 'with a field while it shows' && type && hider !== 'null') continue;
    if (field === 'with a field' && hider === 'a list') continue;
    const allOf = [...(own.allOf ?? []), ...(type ? [when(1, type)] : [])];
    const p = { ...own, ...(allOf.length && { allOf }) };
    const declared = type
      ? { properties: { p } }
      : { allOf: [{ controls: { active: '/g === 0' }, properties: { p } }] };
    for (const [held, value] of Object.entries(HELD))
      for (const [place, [around, give, address]] of Object.entries(PLACES))
        for (const [inputs, list] of Object.entries(INPUTS)) {
          // A merge replaces a list as a whole, so what lies in a row is written by a handler alone.
          if (place === 'a row' && inputs !== 'by a handler') continue;
          const { properties, ...rest } = around(declared);
          console.log(
            JSON.stringify({
              name: ['merged-while-hidden', field, hider, held, place, inputs].join('/'),
              schema: { type: 'object', properties: { g: N, w: N, ...properties }, ...rest },
              inject: { '#/properties/w': [{ when: 1, write: { [`${address}/r`]: 1 } }] },
              initial: { g: 1, ...give(value) },
              steps: list(give),
            }),
          );
        }
  }
