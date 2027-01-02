/**
 * Print the forms of the origin `context-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/context-handlers.mjs [random <first seed> <count>]`. The context turns a condition,
 * so a value a handler or a formula reads changes without an input to the data. No handler sees the context itself. Names:
 * `<part>/<place>/<reader>/<change>`.
 *
 * part    what waits for the context: a field with a value, a field with a default, an object, a row's field, an option, or the
 *         container itself
 * place   the container is a field, a row or the form
 * reader  whole (a handler on the container), inside (on the part), both, formula
 * change  the context turns there and back, together with an input before or after it, or to a value that changes no condition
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

const ORIGIN = 'context-handlers';
const OPEN = "(@).mode === 'open'";
const PARTS = {
  'a field': [{ x: when(OPEN, NUMBER) }, { x: 2 }],
  'a default': [{ x: when(OPEN, { ...NUMBER, default: 7 }) }, {}],
  'an object': [{ x: when(OPEN, object({ i: NUMBER })) }, { x: { i: 2 } }],
  'a text': [{ x: when(OPEN, TEXT) }, { x: '' }],
  'the container': [{ x: NUMBER }, { x: 2 }, true],
};
const PLACES = {
  field: (own, value) => [{ p: own }, { p: value }, ['p'], '#/properties/p'],
  row: (own, value) => [
    { rows: list(own) },
    { rows: [value, value] },
    ['rows', 1],
    '#/properties/rows/items',
  ],
  list: (own, value) => [
    { rows: list(own) },
    { rows: [value, value] },
    ['rows', 1],
    '#/properties/rows',
    '/items',
  ],
};

function printShapes() {
  for (const [part, [properties, value, isWhole]] of Object.entries(PARTS))
    for (const [place, put] of Object.entries(PLACES)) {
      const plain = object({ a: NUMBER, ...properties });
      const [fields, initial, at, pointer, inner = ''] = put(
        isWhole ? when(OPEN, plain) : plain,
        { a: 1, ...value },
      );
      const inside = `${pointer}${inner}/properties/x`;
      const readers = {
        whole: { [pointer]: marks() },
        inside: { [inside]: marks() },
        both: { [pointer]: marks(1), [inside]: marks(2, '/saw') },
        formula: {},
      };
      const turn = (mode, level = 0) => ({ context: { mode, level } });
      const changes = {
        'there and back': [turn('open'), turn('shut'), turn('open')],
        'an input before': [
          { merge: initial },
          turn('open'),
          { set: ['k', 1] },
          turn('shut'),
        ],
        'an input after': [
          turn('open'),
          { set: [[...at, 'a'], 5] },
          turn('shut'),
          { set: ['k', 1] },
        ],
        'nothing turns': [turn('other'), turn('shut'), turn('shut', 1)],
      };
      for (const [reader, inject] of Object.entries(readers))
        for (const [change, steps] of Object.entries(changes)) {
          print(`${ORIGIN}/${part}/${place}/${reader}/${change}`, {
            schema: object({
              k: NUMBER,
              out: NUMBER,
              ...fields,
              ...(reader === 'formula' && {
                d: { ...TEXT, controls: { derived: `/${at.join('/')}/x` } },
                e: { ...TEXT, controls: { derived: `/${at.join('/')} + 1` } },
              }),
            }),
            inject,
            initial,
            context: { mode: 'shut', level: 0 },
            steps: fired(steps),
          });
        }
    }
}

/** Objects and rows whose fields, fragments and options wait for the context, some together with a field of the form. */
function drawSchema({ chance, pick }) {
  const condition = () =>
    pick([
      OPEN,
      OPEN,
      "(@).mode !== 'open'",
      '(@).level === 1',
      `${OPEN} && /k === 1`,
    ]);
  const maybe = (schema) => (chance(0.4) ? when(condition(), schema) : schema);
  const own = maybe({
    ...object({
      a: NUMBER,
      t: maybe(TEXT),
      x: maybe(
        pick([
          NUMBER,
          { ...NUMBER, default: 7 },
          object({ i: NUMBER }),
          list(NUMBER),
        ]),
      ),
    }),
    ...(chance(0.5) && {
      allOf: [
        when(condition(), {
          properties: pick([
            { u: { ...NUMBER, default: 6 } },
            { t: { options: { omitEmpty: true } } },
            { u: TEXT },
          ]),
        }),
      ],
    }),
  });
  const isRow = chance(0.4);
  return {
    schema: object({
      k: NUMBER,
      out: NUMBER,
      ...(isRow ? { rows: list(own) } : { p: own }),
      ...(chance(0.5) && {
        d: {
          ...pick([TEXT, NUMBER]),
          controls: {
            derived:
              (isRow ? '/rows/0' : '/p') +
              pick(['/t', '/x', '']) +
              pick(['', ' + 1']),
          },
        },
      }),
    }),
    context: () => ({
      mode: pick(['open', 'shut']),
      level: pick([0, 1]),
    }),
  };
}

run(ORIGIN, printShapes, drawSchema);
