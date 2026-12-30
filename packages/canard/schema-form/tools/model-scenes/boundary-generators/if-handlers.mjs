/**
 * Print forms of the origin `if-reading`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/if-handlers.mjs [random <first seed> <count>]`. The model reads each condition as
 * an `active`, and the engine gets it as an `if` of the same meaning, because of the origin (`writeConditionsAsIf`). What the
 * `then` brings changes the value a handler or a formula reads. Names: `if-reading/handlers/<then>/<place>/<reader>/<change>`.
 *
 * then    a field with a value, with a default, an object, an option, or a field of the object that gets a default
 * place   the object is a field, a row, or the form
 * reader  whole (a handler on the object), inside (on what the `then` brings), both, parent, formula
 * change  the condition turns there and back, by a merge, by an overwrite, and beside another input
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

const ORIGIN = 'if-reading';
const THENS = {
  'a field': [{ x: NUMBER }, { x: 2 }],
  'a default': [{ x: { ...NUMBER, default: 7 } }, {}],
  'an object': [{ x: object({ i: NUMBER }) }, { x: { i: 2 } }],
  'a text': [{ x: TEXT }, { x: 'a' }],
  'an option': [
    { x: { options: { omitEmpty: true } } },
    { x: '' },
    { x: TEXT },
  ],
};
const PLACES = {
  field: (own, value) => [{ p: own }, { p: value }, ['p'], '#/properties/p'],
  row: (own, value) => [
    { rows: list(own) },
    { rows: [value, value] },
    ['rows', 1],
    '#/properties/rows/items',
    '#/properties/rows',
  ],
  inside: (own, value) => [
    { o: object({ p: own }) },
    { o: { p: value } },
    ['o', 'p'],
    '#/properties/o/properties/p',
    '#/properties/o',
  ],
};

function printShapes() {
  for (const [then, [brought, value, base = {}]] of Object.entries(THENS))
    for (const [place, put] of Object.entries(PLACES)) {
      const own = {
        ...object({ g: NUMBER, a: NUMBER, ...base }),
        allOf: [when('./g === 1', { properties: brought })],
      };
      const [fields, initial, at, pointer, parent] = put(own, {
        g: 0,
        a: 1,
        ...value,
      });
      const inside = base.x
        ? `${pointer}/properties/x`
        : `${pointer}/allOf/0/properties/x`;
      const readers = {
        whole: { [pointer]: marks() },
        inside: { [inside]: marks() },
        both: { [pointer]: marks(1), [inside]: marks(2, '/saw') },
        ...(parent && { parent: { [parent]: marks() } }),
        formula: {},
      };
      const turn = (g) => ({ set: [[...at, 'g'], g] });
      const wrap = (given) =>
        place === 'field'
          ? { p: given }
          : place === 'row'
            ? { rows: [given, given] }
            : { o: { p: given } };
      const changes = {
        'there and back': [turn(1), turn(0), turn(1)],
        'by a merge': [
          { merge: wrap({ g: 1, ...value }) },
          { merge: wrap({ g: 0 }) },
        ],
        'by an overwrite': [
          { overwrite: wrap({ g: 1 }) },
          { overwrite: wrap({ g: 0, ...value }) },
          turn(1),
        ],
        'beside another input': [
          turn(1),
          { set: [[...at, 'a'], 5] },
          turn(0),
          { delete: [[...at, 'a']] },
        ],
      };
      for (const [reader, inject] of Object.entries(readers))
        for (const [change, steps] of Object.entries(changes))
          print(`${ORIGIN}/handlers/${then}/${place}/${reader}/${change}`, {
            schema: object({
              out: NUMBER,
              ...fields,
              ...(reader === 'formula' && {
                d: { ...TEXT, controls: { derived: `/${at.join('/')}/x` } },
                e: { ...TEXT, controls: { derived: `/${at.join('/')} + 1` } },
              }),
            }),
            inject,
            initial,
            steps: fired(steps),
          });
    }
}

/** Objects with one to three conditions on their own fields, some of them one below the other. */
function drawSchema({ chance, pick, many }) {
  const test = () =>
    pick(['./g === 1', './g === 1', './g === 2', "./t === 'a'"]);
  const bring = () =>
    pick([
      NUMBER,
      TEXT,
      { ...NUMBER, default: 7 },
      object({ i: NUMBER }),
      list(NUMBER),
      {
        ...object({ g: NUMBER }),
        allOf: [
          when('./g === 1', { properties: { z: { ...TEXT, default: 'd' } } }),
        ],
      },
    ]);
  const own = {
    ...object({ g: NUMBER, t: TEXT }),
    allOf: many(1, 3, () =>
      when(test(), { properties: { [pick(['x', 'y'])]: bring() } }),
    ),
  };
  const isRow = chance(0.4);
  return {
    schema: object({
      out: NUMBER,
      ...(isRow ? { rows: list(own) } : { p: own }),
      ...(chance(0.5) && {
        d: {
          ...pick([TEXT, NUMBER]),
          controls: {
            derived:
              (isRow ? '/rows/0' : '/p') +
              pick(['/x', '/t', '', '/y']) +
              pick(['', ' + 1']),
          },
        },
      }),
    }),
  };
}

run(ORIGIN, printShapes, drawSchema, 'drawn-handlers');
