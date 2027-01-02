/**
 * Print the forms of the origin `branch-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/branch-handlers.mjs [random <first seed> <count>]`. An object has branches, and a
 * handler or a formula reads the whole object or what a branch brings, so the value it reads changes when the branch turns.
 * Names: `<branches>/<content>/<place>/<reader>/<change>`.
 *
 * branches  tag in `oneOf` or `anyOf`; conditions on each branch of either; open branches of either, without tag or condition
 * content   what the two branches bring: other names, one name with two types, one object with other fields, or a list
 * place     field, or in the rows of a list
 * reader    whole (a handler on the object), branch (stated beside the branch), inside (on what the branch brings), parent (on
 *           the object or the list around it), formula (a text of the branch and the object, read from outside)
 * change    the branch turns, turns back, ends; a value in it changes; everything is merged or replaced at once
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

const ORIGIN = 'branch-handlers';
const CONTENTS = {
  'other names': [{ x: TEXT }, { y: NUMBER }, { x: 'a' }, { y: 5 }, 'x'],
  'other types': [{ x: TEXT }, { x: NUMBER }, { x: 'a' }, { x: 5 }, 'x'],
  'one object': [
    { x: object({ a: TEXT }) },
    { x: object({ b: NUMBER }) },
    { x: { a: 'a' } },
    { x: { b: 5 } },
    'x',
    ['a', 'c'],
  ],
  'a list': [
    { x: list(TEXT) },
    { y: NUMBER },
    { x: ['a', 'b'] },
    { y: 5 },
    'x',
    [0, 'c'],
  ],
  'a default': [
    { x: { ...TEXT, default: 'd' } },
    { y: { ...NUMBER, default: 7 } },
    { x: 'a' },
    { y: 5 },
    'x',
  ],
};
const tag = (value) => ({ type: 'string', const: value });
const BRANCHES = {
  ...Object.fromEntries(
    ['oneOf', 'anyOf'].flatMap((keyword) => [
      [
        `tag ${keyword}`,
        (one, other) => [
          keyword,
          {
            controls: { discriminator: 'kind' },
            [keyword]: [
              { properties: { kind: tag('one'), ...one } },
              { properties: { kind: tag('two'), ...other } },
            ],
          },
        ],
      ],
      [
        `conditions ${keyword}`,
        (one, other) => [
          keyword,
          {
            [keyword]: [
              when("./kind === 'one'", { properties: one }),
              when("./kind === 'two'", { properties: other }),
            ],
          },
        ],
      ],
      [
        `open ${keyword}`,
        (one, other) => [
          keyword,
          { [keyword]: [{ properties: one }, { properties: other }] },
        ],
      ],
    ]),
  ),
};
const PLACES = {
  field: (own, value) => [
    { c: own },
    { c: value },
    ['c'],
    '#/properties/c',
    undefined,
    '/c',
  ],
  row: (own, value) => [
    { rows: list(own) },
    { rows: [value, value] },
    ['rows', 1],
    '#/properties/rows/items',
    '#/properties/rows',
    '/rows/1',
  ],
  nested: (own, value) => [
    { o: object({ c: own }) },
    { o: { c: value } },
    ['o', 'c'],
    '#/properties/o/properties/c',
    '#/properties/o',
    '/o/c',
  ],
};

function printShapes() {
  for (const [branches, divide] of Object.entries(BRANCHES))
    for (const [
      content,
      [one, other, first, second, name, inner = []],
    ] of Object.entries(CONTENTS)) {
      const [keyword, divided] = divide(one, other);
      const own = { ...object({ kind: TEXT, m: NUMBER }), ...divided };
      for (const [place, put] of Object.entries(PLACES)) {
        const [properties, initial, at, pointer, parent, address] = put(own, {
          kind: 'one',
          m: 1,
          ...first,
        });
        const readers = {
          whole: { [pointer]: marks() },
          branch: {
            [`${pointer}/${keyword}/0`]: marks(1),
            [`${pointer}/${keyword}/1`]: marks(2),
          },
          inside: { [`${pointer}/${keyword}/0/properties/${name}`]: marks(1) },
          'whole and inside': {
            [pointer]: marks(1),
            [`${pointer}/${keyword}/0/properties/${name}`]: marks(2, '/saw'),
          },
          ...(parent && { parent: { [parent]: marks() } }),
          formula: {},
        };
        const wrap = (value) =>
          place === 'field'
            ? { c: value }
            : place === 'row'
              ? { rows: [value, value] }
              : { o: { c: value } };
        const turn = (kind) => ({ set: [[...at, 'kind'], kind] });
        const changes = {
          turns: [turn('two'), turn('one')],
          ends: [turn('none'), turn('one')],
          'changes inside': [
            inner.length
              ? { set: [[...at, name, inner[0]], inner[1]] }
              : { set: [[...at, name], 'c'] },
            turn('two'),
          ],
          'is merged': [
            { merge: wrap({ kind: 'two', ...second }) },
            { merge: wrap({ kind: 'one' }) },
          ],
          'is replaced': [
            { overwrite: wrap({ kind: 'two', ...second, ...first }) },
            turn('one'),
            { delete: [at] },
          ],
        };
        for (const [reader, inject] of Object.entries(readers))
          for (const [change, steps] of Object.entries(changes))
            print(
              `${ORIGIN}/${branches}/${content}/${place}/${reader}/${change}`,
              {
                schema: object({
                  out: NUMBER,
                  ...properties,
                  ...(reader === 'formula' && {
                    whole: { ...TEXT, controls: { derived: `${address} + 1` } },
                    below: {
                      type: ['string', 'null'],
                      controls: { derived: `${address}/${name}` },
                    },
                  }),
                }),
                inject,
                initial,
                steps: fired(steps),
              },
            );
      }
    }
}

/** An object with two or three branches of one kind, which share names or not, and sometimes branches below a branch. */
function drawSchema({ chance, pick, count }) {
  const leaf = () =>
    pick([
      NUMBER,
      TEXT,
      { ...TEXT, default: 'd' },
      { type: 'boolean' },
      { type: ['string', 'null'] },
      object({ a: TEXT, b: NUMBER }),
      list(TEXT),
      list(object({ a: NUMBER })),
    ]);
  const divide = (depth) => {
    const keyword = pick(['oneOf', 'anyOf']);
    const way = pick(['tag', 'tag', 'condition', 'open']);
    const branches = Array.from({ length: count(2, 3) }, (_, index) => {
      const properties = Object.fromEntries(
        pick([['x'], ['x', 'y'], ['y' + index], ['x', 'z' + index]]).map(
          (name) => [name, leaf()],
        ),
      );
      if (depth === 0 && chance(0.2))
        properties.w = object({ kind: TEXT }, divide(1));
      if (way === 'tag')
        return { properties: { kind: tag('abc'[index]), ...properties } };
      return way === 'open'
        ? { properties }
        : when(pick([`./kind === '${'abc'[index]}'`, '/on === ' + index]), {
            properties,
          });
    });
    return {
      [keyword]: branches,
      ...(way === 'tag' && { controls: { discriminator: 'kind' } }),
    };
  };
  const own = { ...object({ kind: TEXT, m: NUMBER }), ...divide(0) };
  const paths = chance(0.6) ? ['/c/x', '/c', '/c/y'] : ['/rows/0/x', '/rows/1'];
  const reads = () => ({
    ...pick([TEXT, NUMBER, { type: ['string', 'null'] }]),
    controls: { derived: pick(paths) + pick(['', '', ' + 1']) },
  });
  return {
    schema: object({
      on: NUMBER,
      out: NUMBER,
      ...(paths.length === 3
        ? { c: chance(0.3) ? when('/on !== 2', own) : own }
        : { rows: list(own) }),
      ...(chance(0.5) && { d: reads() }),
    }),
  };
}

run(ORIGIN, printShapes, drawSchema);
