/**
 * Print the forms of `owners-of-a-moved-row` of the boundary table, one JSON object a line, without the answers of the model:
 * `node owners-of-a-moved-row.mjs`. A row moves from one fixed place to the next one and back, and both places declare `p` in another way.
 *
 * from, to   names or rows, with a type or without one, names whose field is an object, a number, or nothing
 * shown      whether the condition of the old place and that of the new one holds as the row moves; each turns afterwards
 * value      an object with a key of its own, an object whose name holds an object, a list, or a list of objects
 * way        a row inserted before it and removed, a row removed before it and inserted, or the list given whole both times
 *
 * Every part of a value has an owner: a field, also one that does not show or cannot read it, or the object or the list itself. A row
 * takes the owners along. What belonged to a field may not show as a key or a row of the container in the new place, and is there again as
 * soon as a declaration gives it a field.
 */
const N = { type: 'number' };
const LAYOUTS = {
  'typed names': { type: 'object', properties: { x: N } },
  names: { properties: { x: N } },
  'deep names': { properties: { x: { properties: { m: N } } } },
  'typed rows': { type: 'array', items: N },
  rows: { items: N },
  'rows of objects': { items: { properties: { m: N } } },
  number: N,
};
const VALUES = {
  object: { x: 7, k: 6 },
  'object below': { x: { m: 7, k: 5 }, k: 6 },
  list: [7, 8],
  'list of objects': [{ m: 7, k: 5 }, 8],
};
const WAYS = {
  'inserted before': (p) => ({
    rows: [{ p }],
    move: { insert: ['rows', 0, {}] },
    back: { remove: ['rows', 0] },
  }),
  'removed before': (p) => ({
    rows: [{}, { p }],
    move: { remove: ['rows', 0] },
    back: { insert: ['rows', 0, {}] },
  }),
  'given whole': (p) => ({
    rows: [{ p }],
    move: { merge: { rows: [{}, { p }] } },
    back: { merge: { rows: [{ p }] } },
  }),
};

for (const [from, first] of Object.entries(LAYOUTS))
  for (const [to, second] of Object.entries(LAYOUTS)) {
    if (from === to) continue;
    for (const isOldShown of [true, false])
      for (const isNewShown of [true, false])
        for (const [held, p] of Object.entries(VALUES))
          for (const [way, build] of Object.entries(WAYS)) {
            const { rows, move, back } = build(p);
            // The row starts at the first place, or at the second one when a row before it goes.
            const [old, next] =
              way === 'removed before' ? ['b', 'a'] : ['a', 'b'];
            const declare = (layout, name) => ({
              type: 'object',
              properties: {
                p: { ...layout, controls: { active: `/${name} === 1` } },
              },
            });
            const places =
              old === 'a'
                ? [declare(first, 'a'), declare(second, 'b')]
                : [declare(second, 'a'), declare(first, 'b')];
            console.log(
              JSON.stringify({
                name: `owners-of-a-moved-row/${from}/${to}/${isOldShown ? 'shown' : 'hidden'}/${isNewShown ? 'shown' : 'hidden'}/${held}/${way}`,
                schema: {
                  type: 'object',
                  properties: {
                    a: N,
                    b: N,
                    rows: { type: 'array', prefixItems: places },
                  },
                },
                initial: { [old]: +isOldShown, [next]: +isNewShown, rows },
                steps: [
                  move,
                  { set: [next, +!isNewShown] },
                  { set: [next, +isNewShown] },
                  back,
                  { set: [old, +!isOldShown] },
                  { set: [old, 1] },
                ],
              }),
            );
          }
  }
