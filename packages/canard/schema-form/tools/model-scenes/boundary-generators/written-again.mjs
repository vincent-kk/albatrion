/**
 * Print the forms of `written-again` of the boundary table, one JSON object a line, without the answers of the model:
 * `node written-again.mjs [<part>]`. The caller writes a value that the field `k` shows already, as whoever writes a whole record again does, while
 * a declaration of the field begins, ends or stays.
 *
 * declarations  what always applies and what only `/on === 1` brings, on the piece around the field or on the field itself: rows, a fixed
 *               place, names, a list or an object without anything below, or only a title
 * place         `k` at the root, in an object or in a row
 * value         a list, a list of objects, an object, a number, null, or an empty container
 * way           merged from above, written whole from above, at the field itself, or given by a handler
 * turn          before the write, with it, after it, or none, in both directions
 *
 * An equal value is no write to a field that holds it, but the rows a caller gives are new ones. So a list that gives its rows up as a
 * declaration begins has to take them from an equal list as well. Every 13th form of the product is printed; the argument is another step, a
 * prime, so that no axis falls out.
 */
const N = { type: 'number' };
const LAYOUTS = {
  rows: { items: N },
  'rows of objects': { items: { properties: { m: N } } },
  place: { prefixItems: [N] },
  names: { properties: { e: N } },
  list: { type: 'array' },
  object: { type: 'object' },
  title: { title: 'k' },
};
const VALUES = {
  list: [7],
  objects: [{ m: 7 }],
  names: { e: 7 },
  number: 5,
  null: null,
  'empty list': [],
  'empty object': {},
};
const PLACES = {
  root: [(own) => own, (own) => own, ['k']],
  object: [
    (own) => ({ properties: { o: own } }),
    (own) => ({ o: own }),
    ['o', 'k'],
  ],
  row: [
    (own) => ({ properties: { l: { type: 'array', items: own } } }),
    (own) => ({ l: [own] }),
    ['l', 0, 'k'],
  ],
};
const PART = Number(process.argv[2] ?? 13);
let count = 0;
const isObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const turnTo = (on) => ({ set: ['on', on] });
const TURNS = {
  none: (on, write) => [write(on)],
  with: (on, write) => [write(1 - on)],
  before: (on, write) => [turnTo(1 - on), write(1 - on)],
  after: (on, write) => [write(on), turnTo(1 - on)],
};

for (const [always, lasting] of Object.entries(LAYOUTS))
  for (const [sometimes, turning] of Object.entries(LAYOUTS))
    for (const condition of ['piece', 'field'])
      for (const [place, [wrap, put, path]] of Object.entries(PLACES))
        for (const [held, value] of Object.entries(VALUES))
          for (const way of ['merge', 'whole', 'field', 'handler'])
            for (const [turn, build] of Object.entries(TURNS))
              for (const on of [0, 1]) {
                if (always === sometimes) continue;
                // The model takes no object for a single field, and a write at the field turns nothing with it.
                if (way === 'field' && (isObject(value) || turn === 'with'))
                  continue;
                if (count++ % PART) continue;
                // Two types without one in common are a conflict that the engine reports by name.
                if ([always, sometimes].sort().join() === 'list,object')
                  continue;
                const active = '/on === 1';
                const own = {
                  type: 'object',
                  allOf: [
                    { properties: { k: lasting } },
                    condition === 'piece'
                      ? { controls: { active }, properties: { k: turning } }
                      : {
                          properties: {
                            k: { ...turning, controls: { active } },
                          },
                        },
                  ],
                };
                const wrapped = wrap(own);
                let inject;
                const WRITES = {
                  merge: (next) => ({
                    merge: { on: next, ...put({ k: value }) },
                  }),
                  whole: (next) => ({
                    overwrite: { on: next, ...put({ k: value }) },
                  }),
                  field: () => ({
                    set: [path.length > 1 ? path : path[0], value],
                  }),
                  handler: (next) => {
                    const given = {
                      '/on': next,
                      [`/${path.join('/')}`]: { give: value },
                    };
                    inject = { '#/properties/w': [{ when: 1, write: given }] };
                    return { set: ['w', 1] };
                  },
                };
                const steps = build(on, WRITES[way]);
                console.log(
                  JSON.stringify({
                    name: `written-again/${always}/${sometimes}/${condition}/${place}/${held}/${way}/${turn}/${on ? 'ends' : 'begins'}`,
                    schema: {
                      ...wrapped,
                      type: 'object',
                      properties: { on: N, w: N, ...wrapped.properties },
                    },
                    initial: { on, ...put({ k: value }) },
                    steps,
                    ...(inject && { inject }),
                  }),
                );
              }
