/**
 * Print the forms of `writes-while-a-row-is-away` of the boundary table, one JSON object a line, without the answers of the model:
 * `node writes-while-a-row-is-away.mjs`. A row with `p` leaves the only place of `prefixItems`, more than one thing happens at the places
 * of `items`, and the row comes back.
 *
 * list     at the root, or in an object
 * first    what the fixed place declares for `p`: rows, names, or a number
 * later    what the later places declare for it: one of the others, or nothing, always or on a condition of its own
 * written  an object, a list, a number, null, a name, a position, or an object without the name
 * course   the row moves on before the write; a second value is written; an input that never settles comes before or after; the
 *          condition is turned on and off after the write or around it; or the row leaves once more
 */
const N = { type: 'number' };
const LAYOUTS = {
  rows: { items: N },
  names: { properties: { x: N } },
  number: N,
};
const KEPT = { rows: [7], names: { x: 7 }, number: 7 };

for (const place of ['root', 'object'])
  for (const first of Object.keys(LAYOUTS))
    for (const later of [...Object.keys(LAYOUTS), 'nothing'])
      for (const isConditional of [false, true]) {
        if (first === later || (later === 'nothing' && isConditional)) continue;
        const isInside = place === 'object';
        const at = isInside ? '/o/r' : '/r';
        const list = isInside ? ['o', 'r'] : 'r';
        const p = `${at}/1/p`;
        const WRITTEN = {
          object: { [p]: { give: { x: 9 } } },
          list: { [p]: { give: [9] } },
          number: { [p]: 9 },
          null: { [p]: { give: null } },
          name: { [`${p}/x`]: 9 },
          position: { [`${p}/0`]: 9 },
          'another object': { [p]: { give: { y: 9 } } },
        };
        const writes = Object.values(WRITTEN);
        const add = { insert: [list, 0, {}] };
        const back = { remove: [list, 0] };
        // `k` is hidden by the value that a handler of `b` gives it, which goes with it, so the input never settles.
        const lost = { set: ['b', 1] };
        const on = { set: ['a', 1] };
        const off = { set: ['a', 0] };
        Object.keys(WRITTEN).forEach((written, index) => {
          const write = { set: ['s', index + 1] };
          const second = (offset) => ({
            set: ['s', ((index + offset) % writes.length) + 1],
          });
          const COURSES = {
            'moved on': [add, add, { set: ['t', index + 1] }, back, back],
            'after the next': [add, second(1), write, back],
            'then the next but two': [add, write, second(3), back],
            'then the last': [add, write, second(6), back],
            'lost before': [add, lost, write, back],
            'lost after': [add, write, lost, back],
            again: [add, write, back, add, back],
            ...(isConditional && {
              'on and off after': [add, write, on, off, back],
              'on and off around': [add, on, write, off, back],
            }),
          };
          const rows = {
            type: 'array',
            prefixItems: [
              { type: 'object', properties: { p: LAYOUTS[first] } },
            ],
            items: {
              type: 'object',
              properties:
                later === 'nothing'
                  ? {}
                  : {
                      p: {
                        ...LAYOUTS[later],
                        ...(isConditional && {
                          controls: { active: '/a === 1' },
                        }),
                      },
                    },
            },
          };
          const value = [{ p: KEPT[first] }];
          for (const [course, steps] of Object.entries(COURSES))
            console.log(
              JSON.stringify({
                name: `writes-while-a-row-is-away/${place}/${first}/${later}/${isConditional ? 'condition' : 'always'}/${written}/${course}`,
                schema: {
                  type: 'object',
                  properties: {
                    a: N,
                    b: N,
                    s: N,
                    t: N,
                    k: {
                      type: 'object',
                      properties: { e: N },
                      controls: { active: '/k/q !== 9' },
                    },
                    ...(isInside
                      ? { o: { type: 'object', properties: { r: rows } } }
                      : { r: rows }),
                  },
                },
                initial: {
                  a: 0,
                  k: { e: 1 },
                  ...(isInside ? { o: { r: value } } : { r: value }),
                },
                inject: {
                  '#/properties/b': [{ when: 1, write: { '/k/q': 9 } }],
                  '#/properties/s': writes.map((entry, row) => ({
                    when: row + 1,
                    write: entry,
                  })),
                  '#/properties/t': writes.map((entry, row) => ({
                    when: row + 1,
                    write: Object.fromEntries(
                      Object.entries(entry).map(([path, data]) => [
                        path.replace('/1/p', '/2/p'),
                        data,
                      ]),
                    ),
                  })),
                },
                steps,
              }),
            );
        });
      }
