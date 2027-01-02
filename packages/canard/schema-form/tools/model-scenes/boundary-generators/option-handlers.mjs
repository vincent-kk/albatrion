/**
 * Print the forms of the origin `option-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/option-handlers.mjs [random <first seed> <count>]`. A fragment turns an output option,
 * so the value a handler or a formula reads changes although no data does. Names: `<case>/<options>/<reader>/<change>`.
 *
 * case     what the option leaves out: an empty text, an empty object, an empty list or a null of an object, or the end of a
 *          list whose rows are null, empty texts, empty objects or empty lists
 * options  what the field states and what the fragment states while `/on` is 1
 * reader   whole (a handler on the object or the list), itself (on what is left out), parent, both, formula
 * change   the option turns on and off, and the empty place gets a value and loses it, before the turn and after it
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

const ORIGIN = 'option-handlers';
const NULLABLE = { type: ['number', 'null'] };
/** Each case: the declaration of the host, how options are put into it, its value, what is left out, and how that gets a value. */
const asName = (declaration, empty, full) => ({
  build: (options) =>
    object({ a: NUMBER, e: { ...declaration, ...(options && { options }) } }),
  piece: (options) => ({ properties: { e: { options } } }),
  option: 'omitEmpty',
  value: { a: 1, e: empty },
  name: 'e',
  inner: '/properties/e',
  fill: full,
  empty,
});
const asEnd = (items, empty, full) => ({
  build: (options) => ({ ...list(items), ...(options && { options }) }),
  piece: (options) => ({ options }),
  option: 'omitTrailingEmpty',
  value: [full, empty, empty],
  name: 1,
  inner: '/items',
  fill: full,
  empty,
});
const CASES = {
  'an empty text': asName(TEXT, '', 'x'),
  'an empty object': asName(object({ b: NUMBER }), {}, undefined),
  'an empty list': asName(list(NUMBER), [], [3]),
  'a null': asName(NULLABLE, null, 4),
  'null rows': asEnd(NULLABLE, null, 4),
  'empty text rows': asEnd(TEXT, '', 'x'),
  'empty object rows': asEnd(object({ b: NUMBER }), {}, undefined),
  'empty list rows': asEnd(list(NUMBER), [], [3]),
};
const OPTIONS = {
  'turned on': [undefined, true],
  'turned off': [true, false],
  'on over off': [false, true],
  'turned off alone': [undefined, false],
};

function printShapes() {
  for (const [
    name,
    { build, piece, option, value, name: place, inner, fill, empty },
  ] of Object.entries(CASES))
    for (const [options, [own, turned]] of Object.entries(OPTIONS)) {
      const host = build(own === undefined ? undefined : { [option]: own });
      const readers = {
        whole: { '#/properties/q/properties/p': marks() },
        itself: { ['#/properties/q/properties/p' + inner]: marks() },
        parent: { '#/properties/q': marks() },
        both: {
          '#/properties/q/properties/p': marks(1),
          ['#/properties/q/properties/p' + inner]: marks(2, '/saw'),
        },
        formula: {},
      };
      const at = ['q', 'p', place];
      const turn = (on) => ({ set: ['on', on] });
      const filled =
        fill === undefined ? { set: [[...at, 'b'], 6] } : { set: [at, fill] };
      const emptied =
        fill === undefined ? { delete: [[...at, 'b']] } : { set: [at, empty] };
      const changes = {
        'on and off': [turn(1), turn(0), turn(1)],
        'filled while on': [turn(1), filled, emptied, turn(0)],
        'filled before': [filled, turn(1), emptied, turn(0)],
      };
      for (const [reader, inject] of Object.entries(readers))
        for (const [change, steps] of Object.entries(changes))
          print(`${ORIGIN}/${name}/${options}/${reader}/${change}`, {
            schema: {
              ...object({
                on: NUMBER,
                out: NUMBER,
                q: object({ p: host }),
                ...(reader === 'formula' && {
                  d: { ...TEXT, controls: { derived: '/q/p + 1' } },
                  e: {
                    type: ['string', 'null'],
                    controls: { derived: `/q/p/${place}` },
                  },
                }),
              }),
              allOf: [
                when('/on === 1', {
                  properties: {
                    q: { properties: { p: piece({ [option]: turned }) } },
                  },
                }),
              ],
            },
            inject,
            initial: { on: 0, q: { p: value } },
            steps: fired(steps),
          });
    }
}

/** Objects and lists with options of their own, and one to three fragments that turn some of them. */
function drawSchema({ chance, pick, many }) {
  const omit = () => ({ options: { omitEmpty: chance(0.6) } });
  const trim = () => ({ options: { omitTrailingEmpty: chance(0.7) } });
  const leaf = () => ({
    ...pick([TEXT, NULLABLE, { type: ['string', 'null'] }]),
    ...(chance(0.4) && omit()),
  });
  const items = pick([leaf(), leaf(), object({ t: leaf() }), list(NULLABLE)]);
  const p = object({
    t: leaf(),
    n: leaf(),
    b: { ...object({ c: leaf() }), ...(chance(0.3) && omit()) },
    l: { ...list(items), ...(chance(0.4) && trim()) },
  });
  const piece = () =>
    pick([
      { p: { properties: { t: omit() } } },
      { p: { properties: { n: omit() } } },
      { p: { properties: { b: omit() } } },
      { p: { properties: { l: trim() } } },
      { p: { properties: { l: { items: omit() } } } },
      { p: { properties: { b: { properties: { c: omit() } } } } },
      { p: omit() },
    ]);
  return {
    schema: {
      ...object({
        on: NUMBER,
        k: NUMBER,
        out: NUMBER,
        p,
        ...(chance(0.5) && {
          d: {
            ...TEXT,
            controls: {
              derived:
                pick(['/p/t', '/p/l', '/p/b', '/p/l/1', '/p/n']) +
                pick(['', ' + 1']),
            },
          },
        }),
      }),
      allOf: many(1, 3, () =>
        when(
          pick(['/on === 1', '/k === 1', "/p/t === ''", '/p/l/0 === null']),
          { properties: piece() },
        ),
      ),
    },
  };
}

run(ORIGIN, printShapes, drawSchema);
