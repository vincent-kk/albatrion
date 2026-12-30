/**
 * Print the forms of `closed-entrances` of the boundary table, one JSON object a line, without the answers of the model:
 * `node closed-entrances.mjs`. One address has rows and names without a type, and its value closes the place of a child as the
 * declaration of the child begins to apply. A handler then turns the value to the other kind.
 *
 * together  the condition brings rows and names at once, where the value stood without a field; the handler gives its value in the same
 *           wave or in the next one, and in some forms the input writes a list as the field shows again
 * turned    one of the two always applies and the condition brings the other, while another declaration may hide the value until then;
 *           the form opens hidden (`turn`) or shown (`load`)
 * replaced  the same, and the hiding declaration is an object with or without a default or a number; what the field shows again is given
 *           in the same wave, in the next one or by the caller
 *
 * A child whose place the value closes has had its entrance, so it takes no default when it shows later in the same input.
 */
const N = { type: 'number' };
const D = { ...N, default: 66 };
const E = { ...N, default: 55 };
const DEEP = {
  properties: {
    x: { type: 'object', properties: { u: { ...N, default: 1 } } },
  },
};
const [ON, OFF] = ['/g === 1', '/g === 0'];

const piece = (p, active) => ({
  ...(active && { controls: { active } }),
  properties: { p },
});
/** How the scene tool of the model spells a value that a handler gives. */
const spell = (value) => (typeof value === 'object' ? { give: value } : value);
const print = (name, allOf, initial, steps, inject) =>
  console.log(
    JSON.stringify({
      name: `closed-entrances/${name}`,
      schema: { type: 'object', properties: { g: N, w: N }, allOf },
      initial: { g: 0, w: 0, ...initial },
      steps,
      ...(inject && { inject }),
    }),
  );

const ROWS = {
  rows: { items: N },
  'rows d': { items: E },
  'places d': { prefixItems: [E, N] },
};
const NAMES = {
  x: { properties: { x: N } },
  'x d': { properties: { x: D } },
  deep: DEEP,
};

function printTogether() {
  const held = {
    list: { p: [7, 8] },
    'empty list': { p: [] },
    names: { p: { x: 5 } },
    'other name': { p: { y: 5 } },
    number: { p: 5 },
    nothing: {},
  };
  const given = {
    nothing: undefined,
    list: [null, 9],
    'long list': [null, 9, null],
    'null in x': { x: null },
    'other name': { y: 9 },
    names: { x: 9 },
    null: null,
  };
  const steps = [{ set: ['w', 1] }, { set: ['g', 0] }, { set: ['g', 1] }];
  const callerSteps = [
    { set: ['g', 1] },
    { set: ['g', 0] },
    { merge: { g: 1, p: [4] } },
  ];
  for (const [n, names] of Object.entries(NAMES))
    for (const [r, rows] of Object.entries(ROWS))
      for (const order of ['names first', 'rows first']) {
        const both = [piece(names, ON), piece(rows, ON)];
        const allOf = order === 'names first' ? both : both.reverse();
        for (const [h, initial] of Object.entries(held))
          for (const [v, value] of Object.entries(given)) {
            const name = `together/${n}/${r}/${order}/${h}/${v}`;
            const isGiven = value !== undefined;
            const write = isGiven && { '/p': spell(value) };
            const next = {
              '#/properties/w': [{ when: 1, write: { '/g': 1 } }],
              ...(isGiven && { '#/properties/g': [{ when: 1, write }] }),
            };
            print(`${name}/next wave`, allOf, initial, steps, next);
            if (isGiven)
              print(`${name}/same wave`, allOf, initial, steps, {
                '#/properties/w': [{ when: 1, write: { '/g': 1, ...write } }],
              });
            if (!isGiven || v === 'list' || v === 'other name')
              print(`${name}/caller`, allOf, initial, callerSteps, next);
          }
      }
}

function printTurned() {
  const names = (x) => ({ properties: { x, y: N } });
  const kinds = {
    'names d, rows': [names(D), { items: N }],
    'rows d, names': [{ items: E }, names(N)],
    'rows, names d': [{ items: N }, names(D)],
    'names d, rows d': [{ properties: { x: D } }, { items: E }],
    'places d, names d': [{ prefixItems: [E, N] }, { properties: { x: D } }],
  };
  const hiding = {
    number: N,
    null: { type: 'null' },
    object: { type: 'object' },
    title: { title: 'k' },
    nothing: undefined,
  };
  const given = {
    'other name': { y: 9 },
    names: { x: 9 },
    'null in x': { x: null },
    'empty object': {},
    list: [null, 9],
    number: 5,
    null: null,
  };
  const held = {
    list: { p: [7] },
    'empty list': { p: [] },
    names: { p: { y: 1 } },
    nothing: {},
  };
  for (const [k, [turning, always]] of Object.entries(kinds))
    for (const [o, other] of Object.entries(hiding)) {
      const allOf = [
        piece(turning, ON),
        piece(always),
        ...(other ? [piece(other, OFF)] : []),
      ];
      for (const [v, value] of Object.entries(given))
        for (const [h, initial] of Object.entries(held))
          for (const way of ['turn', 'load'])
            print(
              `turned/${k}/${o}/${v}/${h}/${way}`,
              allOf,
              { g: way === 'turn' ? 0 : 1, ...initial },
              [
                ...(way === 'turn' ? [{ set: ['g', 1] }] : []),
                { set: ['g', 0] },
                { set: ['g', 1] },
              ],
              {
                '#/properties/g': [{ when: 1, write: { '/p': spell(value) } }],
              },
            );
    }
}

function printReplaced() {
  const hiding = {
    object: { type: 'object' },
    'object d': { type: 'object', properties: { z: { ...N, default: 3 } } },
    number: N,
  };
  const given = {
    list: [null, 9],
    'short list': [9],
    'empty list': [],
    names: { y: 4 },
  };
  const held = { list: [7, 8], names: { x: 5 } };
  const [hide, show] = [{ set: ['g', 0] }, { set: ['g', 1] }];
  for (const [r, rows] of Object.entries(ROWS))
    for (const [n, names] of Object.entries(NAMES))
      for (const [o, other] of Object.entries(hiding))
        for (const always of ['rows', 'names']) {
          const turning = always === 'rows' ? [rows, names] : [names, rows];
          const allOf = [
            piece(turning[0]),
            piece(turning[1], ON),
            piece(other, OFF),
          ];
          for (const [v, value] of Object.entries(given))
            for (const [h, p] of Object.entries(held)) {
              const name = `replaced/${r}/${n}/${o}/${always} always/${v}/${h}`;
              const initial = { g: 1, p };
              const write = { '/p': spell(value) };
              print(
                `${name}/same wave`,
                allOf,
                initial,
                [hide, { set: ['w', 1] }, hide, show],
                {
                  '#/properties/w': [{ when: 1, write: { ...write, '/g': 1 } }],
                },
              );
              print(
                `${name}/next wave`,
                allOf,
                initial,
                [hide, show, hide, show],
                {
                  '#/properties/g': [{ when: 1, write }],
                },
              );
              const shown = Array.isArray(value)
                ? { overwrite: { g: 1, w: 0, p: value } }
                : { merge: { g: 1, p: value } };
              print(`${name}/caller`, allOf, initial, [
                hide,
                shown,
                hide,
                show,
              ]);
            }
        }
}

printTogether();
printTurned();
printReplaced();
