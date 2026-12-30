/**
 * Print the forms of the origin `turning-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/turning-handlers.mjs [random <first seed> <count>]`. A field turns between two kinds
 * while handlers and formulas read it whole. Names: `<way>/<pair>/<reader>/<change>`.
 *
 * way     fragments (each brings one kind under its condition), references (the same by two definitions), union (one
 *         declaration takes both kinds, and the value decides)
 * pair    the two kinds: an object or a list on one side, an object, a list, a number, a text or null on the other
 * reader  both (a handler beside each kind), first (beside the first alone), parent (on the object around the field), formula
 * change  it turns and turns back, is written while the other kind shows, is given the value of the other kind, or is cleared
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

const ORIGIN = 'turning-handlers';
const KINDS = {
  object: [object({ a: NUMBER }), { a: 1 }, ['a', 2]],
  list: [list(NUMBER), [1, 2], [0, 7]],
  number: [NUMBER, 5],
  text: [TEXT, 'x'],
  null: [{ type: 'null' }, null],
};
const PAIRS = [
  ['object', 'number'],
  ['object', 'text'],
  ['object', 'null'],
  ['object', 'list'],
  ['list', 'number'],
  ['list', 'text'],
  ['list', 'null'],
];
const WAYS = {
  fragments: (one, other) => ({
    allOf: [
      when('/on !== 1', { properties: { p: one } }),
      when('/on === 1', { properties: { p: other } }),
    ],
  }),
  references: (one, other) => ({
    $defs: { One: one, Other: other },
    allOf: [
      when('/on !== 1', { properties: { p: { $ref: '#/$defs/One' } } }),
      when('/on === 1', { properties: { p: { $ref: '#/$defs/Other' } } }),
    ],
  }),
  union: (one, other) => ({
    properties: { p: { ...one, ...other, type: [one.type, other.type] } },
  }),
};

function printShapes() {
  for (const [way, build] of Object.entries(WAYS))
    for (const [first, second] of PAIRS) {
      const [one, value, inside] = KINDS[first];
      const [other, otherValue] = KINDS[second];
      const { $defs, ...declared } = build(one, other);
      const own = {
        ...object({ m: NUMBER, ...declared.properties }),
        ...(declared.allOf && { allOf: declared.allOf }),
      };
      const places =
        way === 'union'
          ? ['#/properties/q/properties/p']
          : way === 'references'
            ? ['#/$defs/One', '#/$defs/Other']
            : [
                '#/properties/q/allOf/0/properties/p',
                '#/properties/q/allOf/1/properties/p',
              ];
      const readers = {
        both: Object.fromEntries(
          places.map((place, index) => [place, marks(index + 1)]),
        ),
        ...(places.length > 1 && { first: { [places[0]]: marks() } }),
        parent: { '#/properties/q': marks() },
        formula: {},
      };
      const give = (given) =>
        way === 'union'
          ? { merge: { q: { p: given } } }
          : { merge: { on: given === value ? 0 : 1, q: { p: given } } };
      const turn = (on) => ({ set: ['on', on] });
      const changes = {
        turns:
          way === 'union'
            ? [give(otherValue), give(value)]
            : [turn(1), turn(0), turn(1)],
        'is given the other value': [
          { merge: { q: { p: otherValue } } },
          turn(1),
          { merge: { q: { p: value } } },
          turn(0),
        ],
        'turns with its value': [
          give(otherValue),
          give(value),
          give(otherValue),
        ],
        'changes inside': [
          { set: [['q', 'p', inside[0]], inside[1]] },
          turn(1),
          turn(0),
        ],
        'is cleared': [{ delete: [['q', 'p']] }, turn(1), give(value)],
      };
      for (const [reader, inject] of Object.entries(readers))
        for (const [change, steps] of Object.entries(changes))
          print(`${ORIGIN}/${way}/${first} and ${second}/${reader}/${change}`, {
            schema: {
              ...object({
                on: NUMBER,
                out: NUMBER,
                q: own,
                ...(reader === 'formula' && {
                  d: { ...TEXT, controls: { derived: '/q/p + 1' } },
                  e: { ...TEXT, controls: { derived: '../q/p' } },
                }),
              }),
              ...($defs && { $defs }),
            },
            inject,
            initial: { on: 0, q: { m: 1, p: value } },
            steps: fired(steps),
          });
    }
}

/** A field with two or three pieces of different kinds, in an object, in a row or in the form. */
function drawSchema({ chance, pick, count }) {
  const kinds = () =>
    pick([
      NUMBER,
      TEXT,
      { type: 'null' },
      object({ a: NUMBER, t: TEXT }),
      object({ b: TEXT }),
      list(NUMBER),
      list(object({ a: NUMBER })),
      { ...NUMBER, default: 5 },
    ]);
  const pieces = Array.from({ length: count(2, 3) }, (_, index) =>
    when(pick(['/on === ' + index, `/on === ${index}`, './m === ' + index]), {
      properties: { p: kinds() },
    }),
  );
  const own = { ...object({ m: NUMBER }), allOf: pieces };
  const isRow = chance(0.35);
  return {
    schema: object({
      on: NUMBER,
      out: NUMBER,
      ...(isRow ? { rows: list(own) } : { q: own }),
      ...(chance(0.5) && {
        d: {
          ...pick([TEXT, NUMBER]),
          controls: {
            derived: (isRow ? '/rows/0/p' : '/q/p') + pick(['', ' + 1']),
          },
        },
      }),
    }),
  };
}

run(ORIGIN, printShapes, drawSchema);
