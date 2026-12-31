/**
 * Print the forms of `kept-list-meets-a-proposal` of the boundary table, one JSON object a line, without the answers of the model:
 * `node kept-list-meets-a-proposal.mjs`. The field `p` keeps a list that its own condition hides. A handler turns that condition on and gives
 * `p` a list with the same return, and a condition that reads the first value of `p` decides whether the list has rows.
 *
 * rows       numbers, or objects with a name
 * place      `p` at the root, or in a row that the same input moves: the row that is inserted before it brings the handler
 * condition  the first value is the kept one, is not, is the given one, is there, or nothing about the value; on the rows or on the names
 * kept       a list of one or of two
 * given      an equal list, another one, a longer one, an empty one, one position, or nothing
 *
 * Whoever a row belonged to as the wave started has the part of it that the handler gives: its field, which returns to what it kept first, or
 * the list, which shows it until a field appears there.
 */
const N = { type: 'number' };
const ROWS = {
  numbers: { items: N, of: (n) => n, below: '' },
  objects: {
    items: { properties: { m: N } },
    of: (n) => ({ m: n, e: 1 }),
    below: '/m',
  },
};
const CONDITIONS = {
  'is the kept one': (at) => `${at} === 7`,
  'is not the kept one': (at) => `${at} !== 7`,
  'is the given one': (at) => `${at} === 9`,
  'is there': (at) => `${at} !== undefined`,
  'nothing about it': () => '/a === 1',
};
const GIVEN = {
  equal: [7],
  another: [9],
  longer: [9, 10, 11],
  empty: [],
  position: 9,
  nothing: undefined,
};

for (const [rows, { items, of, below }] of Object.entries(ROWS))
  for (const place of ['root', 'moved row'])
    for (const turned of ['rows', 'names'])
      for (const [condition, read] of Object.entries(CONDITIONS))
        for (const kept of [[7], [7, 8]])
          for (const [given, list] of Object.entries(GIVEN)) {
            const isMoved = place === 'moved row';
            const at = isMoved ? '/rows/1/p' : '/p';
            const own = { active: '/a === 1' };
            const turn = { active: read(`${at}/0${below}`) };
            const names = { properties: { x: N } };
            const [first, second] =
              turned === 'rows' ? [{ items }, names] : [names, { items }];
            const pieces = [
              { controls: turn, properties: { p: first } },
              { properties: { p: { ...second, controls: own } } },
            ];
            const write = {
              '/a': 1,
              ...(given === 'position' && { [`${at}/0${below}`]: 9 }),
              ...(Array.isArray(list) && { [at]: { give: list.map(of) } }),
            };
            const go = isMoved
              ? '#/properties/rows/items/properties/go'
              : '#/properties/w';
            const p = kept.map(of);
            console.log(
              JSON.stringify({
                name: `kept-list-meets-a-proposal/${rows}/${place}/${turned}/${condition}/${kept.length}/${given}`,
                schema: {
                  type: 'object',
                  properties: {
                    a: N,
                    w: N,
                    ...(isMoved && {
                      rows: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: { go: N },
                          allOf: pieces,
                        },
                      },
                    }),
                  },
                  ...(!isMoved && { allOf: pieces }),
                },
                initial: isMoved ? { a: 0, rows: [{ p }] } : { a: 0, p },
                inject: { [go]: [{ when: 1, write }] },
                steps: [
                  isMoved
                    ? { insert: ['rows', 0, { go: 1 }] }
                    : { set: ['w', 1] },
                  { set: ['a', 0] },
                  { set: ['a', 1] },
                ],
              }),
            );
          }
