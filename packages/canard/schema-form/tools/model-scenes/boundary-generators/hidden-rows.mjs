/**
 * Print the forms of `hidden-rows` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/hidden-rows.mjs`. Nothing is drawn.
 *
 * A piece declares a list, and while another piece applies the same address is a field of another kind. The rows of the list
 * are fields that hide then: each keeps its value and gives it back when the list returns, and the value that shows meanwhile
 * has an empty place for it, as an object shows none of its named children. The names list the list, its output options, what
 * follows it, what reads it, and the inputs. `on` is 1 while the list applies, 0 while the other
 * piece does, and 5 while neither does. A place without a field takes no input, so a
 * handler writes there.
 */
const N = { type: 'number' };
const ROW = { type: 'object', properties: { a: N } };
/** The list, what it holds, another value for it, the address of a place in it with a value for that, and a new row. */
const LISTS = {
  numbers: [{ items: N }, [1, 2], [3], ['p', 0], 4, 5],
  objects: [{ items: ROW }, [{ a: 1, z: 5 }, { a: 2 }], [{ a: 3, y: 6 }], ['p', 0, 'a'], 4, { a: 5, z: 7 }],
  lists: [{ items: { type: 'array', items: N } }, [[1], [2, 3]], [[4]], ['p', 0, 0], 5, [6]],
  'tuple with a rest': [{ prefixItems: [N], items: ROW }, [1, { a: 2, z: 5 }], [3, { a: 4 }, { a: 6 }], ['p', 0], 7, { a: 8 }],
  'tuple without a rest': [{ prefixItems: [N] }, [1, 9], [3], ['p', 0], 4, 5],
};
const OPTIONS = { plain: {}, trimmed: { options: { omitTrailingEmpty: true } } };
const FOLLOWERS = {
  'an enum': { enum: [1, 2] },
  properties: { properties: { k: N } },
  nothing: undefined,
  'a list without rows': { type: 'array' },
  'a list without rows that trims': { type: 'array', options: { omitTrailingEmpty: true } },
  number: N,
  'a number beside it': N,
};
/** The list applies beside the number as well, so they have no type in common; where neither did, a field without a type does. */
const BESIDE = 'a number beside it';
const READERS = {
  nothing: {},
  place: {
    properties: { d: { enum: [1], controls: { derived: '/p/0' } } },
    allOf: [{ controls: { active: '/p/0 === undefined' }, properties: { r: { ...N, default: 7 } } }],
  },
  value: {
    properties: { d: { enum: [1], controls: { derived: '/p' } } },
    allOf: [{ controls: { active: "typeof /p === 'object'" }, properties: { r: { ...N, default: 7 } } }],
  },
};
const on = (value) => ({ set: ['on', value] });
/** Run a handler of the form. */
const run = (value) => ({ set: ['w', value] });
const INPUTS = {
  'back, twice': (held) => [{ on: 1, p: held }, [on(0), on(1), on(0), on(1)]],
  'edited first': (held, _, place, value) => [{ on: 1, p: held }, [{ set: [place, value] }, on(0), on(1)]],
  'row pushed first': (held, _, __, ___, row) => [{ on: 1, p: held }, [{ push: ['p', row] }, on(0), on(1)]],
  'whole write meanwhile': (held, other) => [{ on: 1, p: held }, [on(0), { merge: { p: other } }, on(1), on(0), on(1)]],
  'place written meanwhile': (held) => [{ on: 1, p: held, w: 0 }, [on(0), run(1), on(1), on(0), run(2), on(1), on(0)]],
  'turned by a rule that gives a list': (held) => [{ on: 1, p: held, w: 0 }, [run(3), on(1), on(0)]],
  'row added meanwhile': (held, _, __, ___, row, isList) => [
    { on: 1, p: held },
    [on(0), isList ? { push: ['p', row] } : { merge: { p: [...held, row] } }, on(1), on(0), on(1)],
  ],
  'turned by a whole input': (held, other) => [
    { on: 1, p: held },
    [{ merge: { on: 0, p: other } }, on(1), { overwrite: { on: 0, p: held } }, on(1)],
  ],
  'turned by a whole input, then past neither': (held, other) => [
    { on: 1, p: held },
    [{ merge: { on: 0, p: other } }, on(5), { merge: { on: 1, p: held } }, on(0), { merge: { on: 5, p: other } }, on(1)],
  ],
  'past neither': (held, _, place, value) => [
    { on: 1, p: held },
    [{ set: [place, value] }, on(5), on(0), on(1), on(0), on(5), on(1)],
  ],
  'loaded at neither': (held) => [{ on: 5, p: held }, [on(0), on(1), on(0)]],
  'loaded meanwhile': (held) => [{ on: 0, p: held }, [on(1), on(0), on(1)]],
};

for (const [list, [shape, ...values]] of Object.entries(LISTS))
  for (const [trim, options] of Object.entries(OPTIONS))
    for (const [follower, next] of Object.entries(FOLLOWERS))
      for (const [reader, { properties, allOf = [] }] of Object.entries(READERS))
        for (const [inputs, give] of Object.entries(INPUTS)) {
          const [initial, steps] = give(...values, next?.type === 'array');
          const [, other, place, value, row] = values;
          const isBeside = follower === BESIDE;
          const piece = (when, p) => ({ controls: { active: `/on ${when}` }, properties: { p } });
          console.log(
            JSON.stringify({
              name: ['hidden-rows', list, trim, follower, reader, inputs].join('/'),
              schema: {
                type: 'object',
                properties: { on: N, w: N, ...properties },
                allOf: [
                  piece(isBeside ? '!== 5' : '=== 1', { type: 'array', ...shape, ...options }),
                  ...(next ? [piece('=== 0', next)] : []),
                  ...(isBeside ? [piece('=== 5', { enum: [1, 2] })] : []),
                  ...allOf,
                ],
              },
              inject: {
                '#/properties/w': [
                  { when: 1, write: { [`/${place.join('/')}`]: value } },
                  { when: 2, write: { '/p/1': 8 } },
                  { when: 3, write: { '/on': 0, '/p': { give: [...other, row, row] } } },
                ],
              },
              initial,
              steps,
            }),
          );
        }
