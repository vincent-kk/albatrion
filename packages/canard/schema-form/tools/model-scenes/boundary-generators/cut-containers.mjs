/**
 * Print the forms of the origin `cut-containers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/cut-containers.mjs`. They ask what a place keeps that does not show while a
 * handler gives the list around it (settle/DETAIL.md, the rule for values a rule gives). Every combination of the axes is here,
 * except that a way that needs a condition, a row or an object around the list is left out where there is none.
 *
 * inside  what a row of the list `c` holds: nothing more, a list, a hidden field, a hidden list, a hidden row, one of these a
 *         level deeper, a list and a field only a fragment declares, or a default
 * place   why `c` does not show at first: its own condition, a fragment, the object above it, a number, a list read whole or
 *         types without one in common at its address, a tag, or its row
 * way     how the list comes to show and to be given: see WAYS
 *
 * A second group, `rule/…`, is written by hand: each cell of the table in settle/DETAIL.md on its smallest form.
 */
const N = { type: 'number' };
const L = (items, more = {}) => ({ type: 'array', items, ...more });
const O = (properties, more = {}) => ({ type: 'object', properties, ...more });
const act = (active) => ({ controls: { active } });
const print = (name, form) => console.log(JSON.stringify({ name: 'cut-containers/' + name, ...form }));

const INSIDE = {
  numbers: L(N),
  lists: L(L(N)),
  'hidden field': L(O({ a: N, h: { ...N, ...act('../a === 1') } })),
  'hidden list': L(O({ a: N, l: { ...L(N), ...act('../a === 1') } })),
  'hidden row': L({ ...N, ...act('/k !== 1') }),
  'hidden row in a row': L(L({ ...N, ...act('/k !== 1') })),
  fragment: L(O({ a: N }, { allOf: [{ ...act('./a === 1'), properties: { l: L(N), h: N } }] })),
  default: L(L({ ...N, default: 3 })),
};
const base = (properties, more) => O({ on: N, s: N, k: N, ...properties }, more);
const PLACES = {
  own: (c) => ({ schema: base({ c: { ...c, ...act('/on === 1') } }) }),
  fragment: (c) => ({ schema: base({}, { allOf: [{ ...act('/on === 1'), properties: { c } }] }) }),
  above: (c) => ({ schema: base({ b: O({ c }, act('/on === 1')) }), around: 'object' }),
  number: (c) => ({
    schema: base({}, { allOf: [{ ...act('/on === 1'), properties: { c } }, { ...act('/on !== 1'), properties: { c: N } }] }),
  }),
  whole: (c) => ({
    schema: base({}, { allOf: [{ ...act('/on === 1'), properties: { c } }, { ...act('/on !== 1'), properties: { c: { type: 'array' } } }] }),
  }),
  conflict: (c) => ({ schema: base({ c }, { allOf: [{ ...act('/on !== 1'), properties: { c: N } }] }) }),
  tag: (c) => ({
    schema: base({ kind: N }, {
      controls: { discriminator: 'kind' },
      oneOf: [{ properties: { kind: { ...N, const: 1 }, c } }, { properties: { kind: { ...N, const: 2 } } }],
    }),
    isTag: true,
  }),
  row: (c) => ({ schema: base({ r: L(O({ c: { ...c, ...act('/on === 1') } })) }), around: 'row' }),
};
/** Fill a list of `length` rows; each number gets a value of its own, and the first row's `a` is 1. */
function fill(declared, length, from) {
  let next = from;
  const value = (type, index) => {
    if (type.type === 'number') return next++;
    if (type.type === 'array') return Array.from({ length: Math.max(1, length - index) }, (_, at) => value(type.items, at));
    const all = { ...type.properties, ...type.allOf?.[0].properties };
    return Object.fromEntries(
      Object.entries(all).map(([name, inner]) => [name, name === 'a' ? (next++, index === 0 ? 1 : 2) : value(inner, index)]),
    );
  };
  return value(declared, 0);
}
for (const [inside, c] of Object.entries(INSIDE))
  for (const [place, build] of Object.entries(PLACES)) {
    const { schema, around, isTag } = build(c);
    const hold = (value) => (around === 'row' ? { r: [{ c: value }] } : around ? { b: { c: value } } : { c: value });
    const at = around === 'row' ? '/r/0/c' : around ? '/b/c' : '/c';
    const segments = at.split('/').slice(1).map((name) => (name === '0' ? 0 : name));
    const [off, on] = isTag ? [{ kind: 2 }, { kind: 1 }] : [{ on: 0 }, { on: 1 }];
    const turn = (state) => ({ set: Object.entries(state)[0] });
    const again = [turn(off), turn(on)];
    const one = fill(c, 1, 1);
    const two = fill(c, 2, 1);
    const [short, long] = [fill(c, 1, 71), fill(c, 2, 71)];
    const gives = (given, more = {}) => ({ '#/properties/s': [{ when: 1, write: { ...more, [at]: { give: given } } }] });
    const show = { merge: { s: 1, ...on } };
    const WAYS = {
      // The input that shows the list lets the handler give it, longer, equal or shorter than what it holds.
      'given longer': [gives(long), { ...off, ...hold(one) }, [show, ...again]],
      'given equal': [gives(one), { ...off, ...hold(one) }, [show, ...again]],
      'given shorter': [gives(short), { ...off, ...hold(two) }, [show, ...again]],
      // The fields showed before, so they keep originals.
      'shown before, given': [gives(long), { ...on, ...hold(one) }, [turn(off), show, ...again]],
      'shown before, emptied': [gives([]), { ...on, ...hold(two) }, [turn(off), show, ...again]],
      // The caller brings the value in the same input, over another one or none.
      brought: [gives(long), { ...off, ...hold(fill(c, 2, 31)) }, [{ merge: { s: 1, ...on, ...hold(one) } }, ...again]],
      // The handler shows the list itself, or gives it a wave later.
      'shown by the handler': [gives(long, { ['/' + Object.keys(on)[0]]: 1 }), { ...off, ...hold(one) }, [{ set: ['s', 1] }, ...again]],
      'a wave later': [
        { '#/properties/s': [{ when: 1, write: { '/k': 2 } }], '#/properties/k': [{ when: 2, write: { [at]: { give: long } } }] },
        { ...off, ...hold(one) },
        [show, ...again],
      ],
      'one row': [
        { '#/properties/s': [{ when: 1, write: { [at + '/0']: typeof long[0] === 'object' ? { give: long[0] } : long[0] } }] },
        { ...off, ...hold(one) },
        [show, ...again],
      ],
      ...(around && {
        'given around': [
          { '#/properties/s': [{ when: 1, write: { ['/' + segments[0]]: { give: hold(long)[segments[0]] } } }] },
          { ...off, ...hold(one) },
          [show, ...again],
        ],
      }),
      ...(/row/.test(inside) && {
        'rows hidden first': [gives(long), { ...off, k: 1, ...hold(one) }, [show, { set: ['k', 0] }, ...again]],
        'rows hidden first, equal': [gives(one), { ...off, k: 1, ...hold(one) }, [show, { set: ['k', 0] }, ...again]],
        'rows hidden, given after': [gives(long), { ...off, k: 1, ...hold(one) }, [turn(on), { set: ['s', 1] }, { set: ['k', 0] }]],
      }),
    };
    for (const [way, [inject, initial, steps]] of Object.entries(WAYS))
      print(`${inside}/${place}/${way}`, { schema, inject, initial, steps });
  }

const on = act('/on === 1');
const late = { ...N, ...act('/k === 2') };
const kept = O({ a: N, h: late });
const give = (write) => ({ '#/properties/s': [{ when: 1, write }] });
/** `t` clears `/b` and `s` gives it, in one wave. */
const clearAndGive = (value, more = {}) => ({
  '#/properties/s': [{ when: 1, write: { ...more, '/b': { clear: 1 } } }],
  '#/properties/t': [{ when: 1, write: { '/b': { give: value } } }],
});
const show = { merge: { s: 1, on: 1 } };
const later = { set: ['k', 2] };
const rule = (name, properties, inject, initial, steps, more) =>
  print('rule/' + name, { schema: base({ t: N, ...properties }, more), inject, initial, steps });

for (const [what, inner, held, given] of [
  ['object', kept, { a: 1, h: 2 }, { a: 71, h: 72 }],
  ['list', L(kept), [{ a: 1, h: 2 }], [{ a: 71, h: 72 }]],
  ['object in an object', O({ p: kept }), { p: { a: 1, h: 2 } }, { p: { a: 71, h: 72 } }],
]) {
  const hidden = { ...inner, ...on };
  rule(`${what} appears in a cut object`, { b: O({ o: hidden }) }, clearAndGive({ o: given }), { on: 0, b: { o: held } }, [{ merge: { s: 1, t: 1, on: 1 } }, later]);
  rule(`${what} shown there by the wave`, { b: O({ o: hidden }) }, clearAndGive({ o: given }, { '/on': 1 }), { on: 0, b: { o: held } }, [{ merge: { s: 1, t: 1 } }, later]);
  rule(`${what} appears in a row of a cut list`, { b: L(O({ o: hidden })) }, give({ '/b': { give: [{ o: given }] } }), { on: 0, b: [{ o: held }] }, [show, later]);
  rule(`${what} shown there by the wave, in a list`, { b: L(O({ o: hidden })) }, give({ '/on': 1, '/b': { give: [{ o: given }] } }), { on: 0, b: [{ o: held }] }, [{ set: ['s', 1] }, later]);
  rule(`${what} is a row that appears`, { b: L(hidden) }, give({ '/b': { give: [given] } }), { on: 0, b: [held] }, [show, later]);
  rule(`${what} stays hidden in a cut object`, { b: O({ o: { ...inner, ...act('/k === 2') } }) }, clearAndGive({ o: given }), { b: { o: held } }, [{ merge: { s: 1, t: 1 } }, later]);
  // `z` never shows here: a container is noted as cut only when it has a hidden place.
  const beside = { ...N, ...act('/k === 9') };
  rule(`${what} appears in a cut object, and the wave hides it`, { b: O({ o: hidden, z: beside }) }, clearAndGive({ o: given }, { '/on': 0 }), { on: 0, b: { o: held } }, [{ merge: { s: 1, t: 1, on: 1 } }, { set: ['on', 1] }, later]);
  rule(`${what} appears in a cut list, and the wave hides it`, { b: L(O({ o: hidden, z: beside })) }, give({ '/on': 0, '/b': { give: [{ o: given }] } }), { on: 0, b: [{ o: held }] }, [show, { set: ['on', 1] }, later]);
  rule(`${what} is given itself`, { b: hidden }, give({ '/b': { give: given } }), { on: 0, b: held }, [show, later]);
  rule(`${what} is given itself without a value before`, { b: hidden }, give({ '/b': { give: given } }), { on: 0 }, [show, later]);
}
rule('new row that starts from its default', { c: L({ ...kept, default: {} }) }, give({ '/c': { give: [{ a: 71, h: 72 }] } }), { on: 0 }, [show, later]);
rule('object that starts from its default', { c: { ...kept, ...on, default: {} } }, give({ '/c': { give: { a: 71, h: 72 } } }), { on: 0 }, [show, later]);

/** The address holds an object while it shows another type, and a handler gives it a value in that time. */
const turned = { allOf: [{ ...on, properties: { c: kept } }, { ...act('/on !== 1'), properties: { c: N } }] };
for (const [what, write] of Object.entries({
  'an object': { '/c': { give: { a: 71, h: 72 } } },
  'an object without the name': { '/c': { give: { a: 71 } } },
  'a number': { '/c': 5 },
  'a clear': { '/c': { clear: 1 } },
}))
  for (const [when, steps] of Object.entries({
    'while it shows a number': [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }, later],
    'as it turns back': [{ set: ['on', 0] }, show, later],
  })) rule(`another type/${what}/${when}`, {}, give(write), { on: 1, c: { a: 1, h: 2 } }, steps, turned);

/** A write inside a row that waits, over what the address showed before. */
const pairs = L(O({ a: N, b: N }));
for (const [before, build] of Object.entries(PLACES).filter(([name]) => /own|fragment|number|whole|conflict/.test(name)))
  for (const [what, write] of Object.entries({
    'a field': { '/c/0/a': 71 },
    'a key': { '/c/0/x': 71 },
    'a clear': { '/c/0/a': { clear: 1 } },
    'the row': { '/c/0': { give: { a: 71 } } },
  })) print(`rule/inside a waiting row/${before}/${what}`, { schema: build(pairs).schema, inject: give(write), initial: { on: 0, c: [{ a: 1, b: 2 }] }, steps: [show] });

/** Rows with defaults that appear together with their list or a step later. */
const three = { ...N, default: 3 };
for (const [what, inner, held, given] of [
  ['numbers', L(three), [1], [71, 72]],
  ['objects', L(O({ a: three, b: N, x: O({ c: three, d: N }) })), [{ a: 1, x: { c: 1 } }], [{ a: 71, b: 72, x: { c: 73, d: 74 } }, { a: 75 }]],
  ['lists', L(L(three)), [[1]], [[71, 72], [73]]],
  ['hidden fields', L(O({ a: three, h: late })), [{ a: 1, h: 2 }], [{ a: 71, h: 72 }, { h: 73 }]],
])
  for (const [before, build] of Object.entries(PLACES).filter(([name]) => /own|number|whole/.test(name)))
    for (const [where, write] of Object.entries({ row: { '/c/0': { give: given } }, list: { '/c': { give: [given] } } }))
      print(`rule/defaults/${what}/${before}/${where}`, { schema: build(L(inner)).schema, inject: give(write), initial: { on: 0, c: [held] }, steps: [show, later] });
