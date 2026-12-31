/**
 * Print the forms of `read-through-a-union` of the boundary table, one JSON object a line, without the answers of the model:
 * `node read-through-a-union.mjs`. A formula reads below `box`, one field that is an object or a list by its value, while its value turns.
 *
 * address    what the formula reads: a row, a name or something in one of them
 * inside     what holds `box`: the form, a row or an object
 * loaded     the value of `box` at first
 * next       the value that the first input gives it, before every form takes the same ones
 */
const number = { type: 'number' };
const rowsWithNames = { type: 'object', properties: { v: number } };
const ADDRESSES = { '/box/0': number, '/box/a': number, '/box/1': number, '/box/b/c': number, '/box/0/v': rowsWithNames };
const VALUES = { list: [1, 2], object: { a: 5, b: { c: 6 } }, nothing: undefined, rows: [{ v: 1 }, { v: 2 }] };
const HOLDERS = {
  form: { at: '', declare: (fields) => fields, hold: (value) => value },
  row: {
    at: '/r/0',
    declare: (properties) => ({ r: { type: 'array', items: { type: 'object', properties } } }),
    hold: (value) => ({ r: [value] }),
  },
  object: {
    at: '/o',
    declare: (properties) => ({ o: { type: 'object', properties } }),
    hold: (value) => ({ o: value }),
  },
};

for (const [address, items] of Object.entries(ADDRESSES))
  for (const [inside, { at, declare, hold }] of Object.entries(HOLDERS))
    for (const [loaded, value] of Object.entries(VALUES))
      for (const next of ['list', 'object', 'rows']) {
        const box = {
          type: ['object', 'array'],
          properties: { a: number, b: { type: 'object', properties: { c: number } } },
          items,
        };
        const see = { ...number, controls: { derived: `${at}${address} + 1` } };
        console.log(
          JSON.stringify({
            name: ['read-through-a-union', address.slice(1).replaceAll('/', '.'), inside, 'formula', loaded, next].join('/'),
            schema: { type: 'object', properties: { ...declare({ box }), see } },
            initial: hold(value === undefined ? {} : { box: value }),
            steps: [next, 'list', 'object', 'rows'].map((name) => ({ merge: hold({ box: VALUES[name] }) })),
          }),
        );
      }
