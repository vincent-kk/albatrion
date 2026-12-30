/**
 * Print the forms of `fields-below-a-returning-condition` of the boundary table, one JSON object a line, without the answers of the
 * model: `node tools/model-scenes/boundary-generators/fields-below-a-returning-condition.mjs`. Nothing is drawn.
 *
 * `A` has a field `k`, and a piece of `A` gives it the type of an object. Another piece writes rows for it, and a third one fields. On
 * the first level the type always applies, so `k` has no node for the rows, and what they hold is not met there. `A` comes back under
 * a condition. On that level every piece stands under one, so `k` has a node for the rows as well, although the type leaves them no
 * value. The level itself has the same declarations and is an object like the first one. The names list what the rows hold, what
 * stands on their piece, how `A` comes back, where it is used first, and what is loaded.
 */
const NUMBER = { type: 'number' };
const A = { $ref: '#/$defs/A' };
const when = (active, piece) => (active ? { ...piece, controls: { active } } : piece);
const FIELDS = { properties: { e: when('/u === 1', NUMBER), f: { ...NUMBER, default: 5 } } };
const HELD = {
  'a field with a condition': FIELDS,
  'a list with such a row': { properties: { list: { type: 'array', items: FIELDS } } },
  'a condition of its own': when('/u === 1', { properties: { f: NUMBER } }),
};
const PIECES = { 'no condition': undefined, 'the level': './x === 1' };
const RETURNS = {
  'as a field': { next: when('../x === 1', A) },
  'as rows': { next: { type: 'array', items: when('../../x === 1', A) } },
  'below a field': { next: when('../x === 1', { type: 'object', properties: { in: A } }) },
};
const PLACES = {
  'at once': (schema) => schema,
  'below a field': (schema) => ({ type: 'object', properties: { in: schema } }),
};
const WRAPS = { 'as a field': (level) => level, 'as rows': (level) => [level], 'below a field': (level) => ({ in: level }) };
const LOADS = {
  fields: (wrap) => ({ x: 1, k: { e: 1 }, next: wrap({ x: 1, k: { e: 2 }, next: wrap({ x: 1, k: { e: 3 } }) }) }),
  nothing: (wrap) => ({ x: 1, next: wrap({ x: 1 }) }),
};
for (const [held, items] of Object.entries(HELD))
  for (const [on, active] of Object.entries(PIECES))
    for (const [back, next] of Object.entries(RETURNS))
      for (const [place, wrap] of Object.entries(PLACES))
        for (const [given, load] of Object.entries(LOADS)) {
          const r = load(WRAPS[back]);
          const at = place === 'at once' ? ['r'] : ['r', 'in'];
          const pieces = [{ type: 'object' }, when(active, { items }), FIELDS];
          console.log(
            JSON.stringify({
              name: `fields-below-a-returning-condition/${held}/${on}/${back}/${place}/${given}`,
              schema: {
                type: 'object',
                properties: { u: NUMBER, r: wrap(A) },
                $defs: {
                  A: {
                    properties: { x: NUMBER },
                    allOf: [...pieces.map((k) => ({ properties: { k } })), { properties: next }],
                  },
                },
              },
              initial: { u: 1, r: place === 'at once' ? r : { in: r } },
              steps: [{ set: ['u', 0] }, { set: ['u', 1] }, { set: [[...at, 'x'], 0] }, { set: [[...at, 'x'], 1] }],
            }),
          );
        }
