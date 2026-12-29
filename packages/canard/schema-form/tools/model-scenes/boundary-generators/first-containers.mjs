/**
 * Print the forms drawn for the origin `first-containers`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/first-containers.mjs`. An input brings a row, a list or an object to an address
 * of one or two types, and a condition reads there in the same moment, at times a row or an object nothing has read before.
 * `g` takes its default when the condition holds for a moment only, keeps it while it is hidden, and shows it at the end.
 */
const number = { type: 'number' };
const when = (active, piece) => ({ controls: { active }, ...piece });
const rows = { type: 'array', items: { type: 'object', properties: { x: number } } };
const box = { type: 'object', properties: { y: { type: 'object', properties: { x: number } } } };
/** The types of `l`: which declaration gives it while `on` is 1, and which one beside it does not apply. */
const types = {
  'one type': (own) => ({ allOf: [when('/on === 1', { properties: { l: own } })] }),
  'number off': (own) => ({
    allOf: [when('/on === 1', { properties: { l: own } }), when('/on === 2', { properties: { l: number } })],
  }),
  'number first': (own) => ({
    allOf: [when('/on === 2', { properties: { l: number } }), when('/on === 1', { properties: { l: own } })],
  }),
  'list and object': (own) => ({
    allOf: [
      when('/on === 1', { properties: { l: own } }),
      when('/on === 2', { properties: { l: own === rows ? box : rows } }),
    ],
  }),
};
/** What `l` holds, and the addresses below it a condition reads. */
const contents = {
  rows: { own: rows, value: () => [{ x: 5 }], ends: ['', '/0', '/0/x'] },
  box: { own: box, value: () => ({ y: { x: 5 } }), ends: ['', '/y', '/y/x'] },
};
/** How the value comes: the form around `l`, its address, the first data and the input. */
const arrivals = {
  'insert before': {
    place: 'row',
    at: '/d/0/l',
    first: (row) => [row()],
    step: (row) => ({ insert: ['d', 0, row()] }),
  },
  'insert after': {
    place: 'row',
    at: '/d/1/l',
    first: (row) => [row()],
    step: (row) => ({ insert: ['d', 1, row()] }),
  },
  'into an empty list': { place: 'row', at: '/d/0/l', first: () => [], step: (row) => ({ insert: ['d', 0, row()] }) },
  'a new list': { place: 'row', at: '/d/0/l', first: () => null, step: (row) => ({ set: [['d'], [row()]] }) },
  remove: { place: 'row', at: '/d/0/l', first: (row) => [{}, row()], step: () => ({ remove: ['d', 0] }) },
  'a new object': { place: 'object', at: '/d/l', first: () => null, step: (row) => ({ set: [['d'], row()] }) },
};
/** Who asks: the field itself, or a piece that brings it. */
const readers = {
  field: (active) => ({ properties: { g: { ...number, default: 99, controls: { active } } } }),
  piece: (active) => ({ allOf: [when(active, { properties: { g: { ...number, default: 99 } } })] }),
};

for (const [type, declare] of Object.entries(types))
  for (const [content, { own, value, ends }] of Object.entries(contents))
    for (const [arrival, { place, at, first, step }] of Object.entries(arrivals))
      for (const end of ends)
        for (const [reader, ask] of Object.entries(readers)) {
          const row = () => ({ l: value() });
          const item = { type: ['object', 'null'], properties: {}, ...declare(own) };
          const { properties, allOf = [] } = ask(`${at}${end} === undefined`);
          const schema = {
            type: 'object',
            properties: {
              on: number,
              d: place === 'row' ? { type: ['array', 'null'], items: item } : item,
              ...properties,
              mark: number,
            },
            allOf: [...allOf, when('/mark === 1', { properties: { g: { default: 6 } } })],
          };
          const name = ['first-containers', type, content, arrival, end || '/', reader].join('/');
          const steps = [step(row), { set: [['mark'], 1] }, { set: [['on'], 0] }];
          console.log(JSON.stringify({ name, schema, initial: { on: 1, d: first(row), mark: 0 }, steps }));
        }

/** How a new row comes that asks for an address which stands outside of it. */
const askers = {
  'insert into rows': { first: [{}], step: { insert: ['r', 0, {}] } },
  'insert into nothing': { first: [], step: { insert: ['r', 0, {}] } },
  'a new list': { first: null, step: { set: [['r'], [{}, {}]] } },
};
for (const [type, declare] of Object.entries(types))
  for (const [content, { own, value, ends }] of Object.entries(contents))
    for (const [asker, { first, step }] of Object.entries(askers))
      for (const end of ends) {
        const active = `/o/l${end} === undefined`;
        const item = {
          type: 'object',
          properties: { g: { ...number, default: 99, controls: { active } } },
          allOf: [when('/mark === 1', { properties: { g: { default: 6 } } })],
        };
        const schema = {
          type: 'object',
          properties: {
            on: number,
            o: { type: 'object', properties: {}, ...declare(own) },
            r: { type: ['array', 'null'], items: item },
            mark: number,
          },
        };
        const name = ['first-containers', 'asked by a row', type, content, asker, end || '/'].join('/');
        const steps = [step, { set: [['mark'], 1] }, { set: [['on'], 0] }];
        console.log(JSON.stringify({ name, schema, initial: { on: 1, o: { l: value() }, r: first, mark: 0 }, steps }));
      }
