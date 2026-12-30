/**
 * Print the forms of the origin `recursive-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/recursive-handlers.mjs [random <first seed> <count>]`. A definition holds itself, and
 * a handler on it sees the whole branch below, so a change in a leaf wakes every ancestor. Names:
 * `<recursion>/<entry>/<handler>/<effect>/<change>`.
 *
 * recursion  object (a field that takes null), list (a list of itself in it), pure (a list whose rows are lists)
 * entry      field (one of them), rows (a list of them), both
 * handler    whole (on the definition), next (on the field or the list that holds the next one), leaf (on a number in it), all
 * effect     marks (each writes the same place, so the last writer shows), own (writes a number of its own level), up (writes a
 *            number of the level above, which wakes that level again)
 * change     what the inputs do, at the deepest level, in the middle, or to the number of levels
 * The table leaves out the forms whose handler opens level after level, because the model does not answer them.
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
} from '../reader-forms.mjs';

const ORIGIN = 'recursive-handlers';
const D = { $ref: '#/$defs/D' };
const fields = { v: NUMBER, m: NUMBER };
const RECURSIONS = {
  object: {
    D: { ...object({ ...fields, next: D }), type: ['object', 'null'] },
    next: '/properties/next',
    leaf: '/properties/v',
    value: { v: 1, next: { v: 2, next: { v: 3, next: null } } },
    small: { v: 5, next: null },
    changes: (at) => ({
      'the leaf': [{ set: [[...at, 'next', 'next', 'v'], 9] }],
      'the middle': [{ set: [[...at, 'next', 'v'], 9] }],
      'one level less': [{ set: [[...at, 'next', 'next'], null] }],
      'the next level gone': [{ delete: [[...at, 'next']] }],
      'the same again': [{ set: [[...at, 'next', 'next', 'v'], 3] }],
    }),
  },
  list: {
    D: object({ ...fields, next: list(D) }),
    next: '/properties/next',
    leaf: '/properties/v',
    value: { v: 1, next: [{ v: 2, next: [{ v: 3 }] }, { v: 4 }] },
    small: { v: 5 },
    changes: (at) => ({
      'the leaf': [{ set: [[...at, 'next', 0, 'next', 0, 'v'], 9] }],
      'the middle': [{ set: [[...at, 'next', 0, 'v'], 9] }],
      'one level more': [
        { push: [[...at, 'next', 1, 'next'], { v: 5, next: [{ v: 6 }] }] },
      ],
      'an empty level': [{ push: [[...at, 'next', 0, 'next']] }],
      'a row moves': [
        { remove: [[...at, 'next'], 0] },
        { insert: [[...at, 'next'], 0, { v: 7 }] },
      ],
      'one level less': [{ set: [[...at, 'next', 0, 'next'], []] }],
    }),
  },
  pure: {
    D: list(D),
    next: '/items',
    value: [[[]], []],
    small: [],
    changes: (at) => ({
      'the leaf': [{ push: [[...at, 0, 0], []] }],
      'the middle': [{ push: [[...at, 0], [[]]] }],
      'an empty level': [{ push: [[...at, 1]] }],
      'a row moves': [{ remove: [at, 0] }, { insert: [at, 0, [[]]] }],
      'one level less': [{ clear: [[...at, 0]] }],
    }),
  },
};
const ENTRIES = {
  field: (value) => [{ p: D }, { p: value }, ['p'], '/p'],
  rows: (value, small) => [
    { rows: list(D) },
    { rows: [small, value] },
    ['rows', 1],
    '/rows/1',
  ],
  both: (value, small) => [
    { p: D, rows: list(D) },
    { p: small, rows: [value] },
    ['rows', 0],
    '/rows/0',
  ],
};

function printShapes() {
  for (const [
    recursion,
    { D: definition, next, leaf, value, small, changes },
  ] of Object.entries(RECURSIONS))
    for (const [entry, enter] of Object.entries(ENTRIES)) {
      const [properties, initial, at] = enter(value, small);
      const pointers = {
        whole: ['#/$defs/D'],
        next: ['#/$defs/D' + next],
        ...(leaf && { leaf: ['#/$defs/D' + leaf] }),
      };
      pointers.all = Object.values(pointers).flat();
      const effects = {
        marks: (mark) => marks(mark),
        ...(leaf && {
          // A write into a null would open one level after the other.
          own: (mark) => [
            { when: null, write: { '/out': mark } },
            { write: { '/out': mark, './m': 8 } },
          ],
          up: (mark) => [{ write: { '/out': mark, '../m': 8 } }],
        }),
      };
      for (const [handler, places] of Object.entries(pointers))
        for (const [effect, build] of Object.entries(effects))
          for (const [change, steps] of Object.entries(changes(at)))
            print(
              `${ORIGIN}/${recursion}/${entry}/${handler}/${effect}/${change}`,
              {
                schema: {
                  ...object({ out: NUMBER, ...properties }),
                  $defs: { D: definition },
                },
                inject: Object.fromEntries(
                  places.map((place, index) => [place, build(index + 1)]),
                ),
                initial,
                steps: fired(steps),
              },
            );
    }
}

/** A definition that holds itself by one or two ways, sometimes under a condition, with a formula or a text beside. */
function drawSchema({ chance, pick }) {
  const next = pick([
    () => ({ next: D }),
    () => ({ next: list(D) }),
    () => ({ next: list(D, { options: { omitTrailingEmpty: true } }) }),
    () => ({ next: D, more: list(D) }),
    () => ({ next: { ...D, controls: { active: '../v === 1' } } }),
  ])();
  const needsNull = 'next' in next && next.next.$ref;
  const properties = {
    v: NUMBER,
    ...(chance(0.6) && { t: TEXT }),
    ...(chance(0.4) && {
      d: {
        ...pick([NUMBER, TEXT]),
        controls: {
          derived: pick([
            '../v + 1',
            '/k + 1',
            ...(chance(0.5) ? ['../next/v'] : []),
          ]),
        },
      },
    }),
    ...next,
  };
  const definition = {
    type: needsNull ? ['object', 'null'] : 'object',
    properties,
    ...(chance(0.3) && {
      allOf: [
        {
          controls: { active: pick(['./v === 1', '/k === 1']) },
          properties: { u: { ...NUMBER, default: 6 } },
        },
      ],
    }),
  };
  return {
    schema: {
      ...object({
        k: NUMBER,
        out: NUMBER,
        ...pick([{ p: D }, { rows: list(D) }, { p: D, rows: list(D) }]),
      }),
      $defs: { D: definition },
    },
  };
}

run(ORIGIN, printShapes, drawSchema);
