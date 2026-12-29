/**
 * Print the forms drawn for the origin `padded-rows`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/padded-rows.mjs`. Two definitions list each other as rows without any condition,
 * and a field meets both. Fields nobody uses and other places of the definitions decide which place compiles a shared template
 * first; a row holds and shows what it does without them. The default of `s` tells which definition supplies a row.
 */
const number = { type: 'number' };
const use = (name) => ({ $ref: `#/$defs/${name}` });
/** How a definition lists its rows. */
const lists = { x: { items: use('X') }, y: { items: use('Y') }, xy: { allOf: [{ items: use('X') }, { items: use('Y') }] }, yx: { allOf: [{ items: use('Y') }, { items: use('X') }] } };
const pads = { none: [0, 0], before: [1, 0], after: [0, 1], both: [1, 1] };
const define = (name, list, value) => ({ type: 'object', title: name, properties: { s: { ...number, default: value }, k: { type: 'array', ...list } } });
/** How the field `o` meets both definitions. */
const roots = {
  beside: (pad) => ({ $ref: '#/$defs/U', properties: { o: use('Y') }, defs: { U: { type: 'object', properties: pad({ o: use('X') }) } } }),
  turned: (pad) => ({ $ref: '#/$defs/U', properties: { o: use('X') }, defs: { U: { type: 'object', properties: pad({ o: use('Y') }) } } }),
  pieces: (pad) => ({ type: 'object', allOf: [{ properties: pad({ o: use('X') }) }, { properties: { o: use('Y') } }], defs: {} }),
};
for (const [root, make] of Object.entries(roots))
  for (const [one, first] of Object.entries(lists))
    for (const [other, second] of Object.entries(lists))
      for (const [pad, [before, after]] of Object.entries(pads))
        for (const twice of [false, true]) {
          const { defs, ...p } = make((fields) => ({
            ...(before && { pad: number }),
            ...fields,
            ...(after && { tail: number }),
          }));
          const schema = {
            type: 'object',
            $defs: { X: define('X', first, 1), Y: define('Y', second, 2), ...defs },
            properties: {
              ...(twice && { early: { type: 'object', properties: { o: use('Y') } } }),
              p,
              ...(twice && { late: { type: 'object', properties: { o: use('X') } } }),
            },
          };
          const o = { k: [{ k: [{ k: [{}] }, {}] }] };
          console.log(
            JSON.stringify({
              name: ['padded-rows', root, one, other, pad, twice ? 'around' : 'alone'].join('/'),
              schema,
              initial: { p: { o }, ...(twice && { early: { o }, late: { o } }) },
              steps: [{ push: [['p', 'o', 'k', 0, 'k']] }],
            }),
          );
        }
