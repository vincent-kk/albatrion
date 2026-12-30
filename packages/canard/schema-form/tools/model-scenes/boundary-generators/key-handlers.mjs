/**
 * Print the forms of the origin `key-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/key-handlers.mjs [random <first seed> <count>]`. An object holds keys that no
 * declaration names, or names a fragment claims later, while a handler or a formula reads the object whole. Names:
 * `<object>/<claim>/<reader>/<change>`.
 *
 * object  open, closed (`additionalProperties: false`), required (it requires a declared and a missing name), row (an open
 *         object in a list), inside (an open object in an object)
 * claim   what the fragment of `/on` declares: the undeclared key `u` with its own type, with another type, with a default, as an
 *         object while the value is one, or nothing
 * reader  whole (a handler on the object), claimed (on the claimed key), both, parent, formula (the key and the object)
 * change  the claim comes and goes, the key is written by a merge, goes by an overwrite, or a declared field changes beside it
 */
import {
  NUMBER,
  TEXT,
  fired,
  list,
  marks,
  object,
  print,
  run,
  when,
} from '../reader-forms.mjs';

const ORIGIN = 'key-handlers';
const CLAIMS = {
  'its type': [NUMBER, 2, 6],
  'another type': [TEXT, 2, 6],
  'a type that does not read it': [NUMBER, 'x', 6],
  'a default': [{ ...NUMBER, default: 9 }, undefined, 6],
  'an object': [object({ i: NUMBER }), { i: 1, j: 2 }, { i: 3 }],
  'a list': [list(NUMBER), [1, 2], [3]],
  nothing: [undefined, 2, 6],
};
const OBJECTS = {
  open: [
    {},
    (own) => ({ p: own }),
    (value) => ({ p: value }),
    ['p'],
    '#/properties/p',
  ],
  closed: [
    { additionalProperties: false },
    (own) => ({ p: own }),
    (value) => ({ p: value }),
    ['p'],
    '#/properties/p',
  ],
  required: [
    { required: ['a', 'missing'] },
    (own) => ({ p: own }),
    (value) => ({ p: value }),
    ['p'],
    '#/properties/p',
  ],
  row: [
    {},
    (own) => ({ rows: list(own) }),
    (value) => ({ rows: [{ a: 0 }, value] }),
    ['rows', 1],
    '#/properties/rows/items',
    '#/properties/rows',
  ],
  inside: [
    {},
    (own) => ({ o: object({ p: own }) }),
    (value) => ({ o: { p: value } }),
    ['o', 'p'],
    '#/properties/o/properties/p',
    '#/properties/o',
  ],
};

function printShapes() {
  for (const [name, [more, put, wrap, at, pointer, parent]] of Object.entries(
    OBJECTS,
  ))
    for (const [claim, [claimed, held, next]] of Object.entries(CLAIMS)) {
      const own = {
        ...object({ a: NUMBER }, more),
        ...(claimed && {
          allOf: [when('/on === 1', { properties: { u: claimed } })],
        }),
      };
      const key = `${pointer}/allOf/0/properties/u`;
      const readers = {
        whole: { [pointer]: marks() },
        ...(claimed && {
          claimed: { [key]: marks() },
          both: { [pointer]: marks(1), [key]: marks(2, '/saw') },
        }),
        ...(parent && { parent: { [parent]: marks() } }),
        formula: {},
      };
      const value = { a: 1, ...(held !== undefined && { u: held }), x: 3 };
      const turn = (on) => ({ set: ['on', on] });
      const put2 = (given) =>
        name === 'row'
          ? { set: [['rows'], [{ a: 0 }, given]] }
          : { merge: wrap(given) };
      const changes = {
        'comes and goes': [turn(1), turn(0), turn(1)],
        'the key is written': [
          put2({ a: 1, u: next, x: 3 }),
          turn(1),
          put2({ a: 1, u: held ?? 7, x: 3 }),
          turn(0),
        ],
        'the key goes': [
          { overwrite: { on: 1, ...wrap({ a: 1 }) } },
          turn(0),
          { overwrite: { on: 0, ...wrap(value) } },
        ],
        'a field beside': [
          { set: [[...at, 'a'], 5] },
          turn(1),
          { delete: [[...at, 'a']] },
        ],
        'another key': [put2({ ...value, x: 4 }), put2({ ...value, y: 5 })],
      };
      for (const [reader, inject] of Object.entries(readers))
        for (const [change, steps] of Object.entries(changes))
          print(`${ORIGIN}/${name}/${claim}/${reader}/${change}`, {
            schema: object({
              on: NUMBER,
              out: NUMBER,
              ...put(own),
              ...(reader === 'formula' && {
                d: { ...TEXT, controls: { derived: `/${at.join('/')}/u` } },
                e: { ...TEXT, controls: { derived: `/${at.join('/')} + 1` } },
              }),
            }),
            inject,
            initial: { on: 0, ...wrap(value) },
            steps: fired(steps),
          });
    }
}

/** An object whose fragments claim some of the names its value has, in the form, in a row or in an object. */
function drawSchema({ chance, pick, many }) {
  const claim = () =>
    pick([
      NUMBER,
      TEXT,
      { ...NUMBER, default: 9 },
      { ...TEXT, default: 'd' },
      object({ i: NUMBER }),
      list(NUMBER),
      { type: ['string', 'null'] },
    ]);
  const pieces = many(1, 3, () =>
    when(
      pick([
        '/on === 1',
        '/k === 1',
        './a === 1',
        './u === 1',
        './w !== undefined',
      ]),
      {
        properties: Object.fromEntries(
          pick([['u'], ['w'], ['u', 'w'], ['extra']]).map((name) => [
            name,
            claim(),
          ]),
        ),
      },
    ),
  );
  const own = {
    ...object({ a: NUMBER, t: TEXT }),
    ...(chance(0.3) && { additionalProperties: false }),
    ...(chance(0.3) && { required: pick([['a'], ['u'], ['a', 'w']]) }),
    allOf: pieces,
  };
  const isRow = chance(0.4);
  return {
    schema: object({
      on: NUMBER,
      k: NUMBER,
      out: NUMBER,
      ...(isRow ? { rows: list(own) } : { p: own }),
      ...(chance(0.5) && {
        d: {
          ...pick([TEXT, NUMBER]),
          controls: {
            derived:
              (isRow ? '/rows/0' : '/p') +
              pick(['/u', '/w', '', '/extra']) +
              pick(['', ' + 1']),
          },
        },
      }),
    }),
  };
}

run(ORIGIN, printShapes, drawSchema);
