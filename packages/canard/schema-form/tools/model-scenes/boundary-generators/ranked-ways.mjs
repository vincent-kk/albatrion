/**
 * Print the forms of `ranked-ways` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/ranked-ways.mjs`. Nothing is drawn.
 *
 * Two handlers write one address in one wave, so the last one called decides what is left. Names of one rank take their place from
 * the first open way to their parent, at every parent.
 *
 * tie         `D` and `E` bring `f` and `g`. The names list the place (the root, `p`, a row), how many properties lie between, how the
 *             last piece refers to both, whether another name stands before `f` or `g`, what an earlier piece declares, and which
 *             ways have a condition
 * interleave  the names `a`, `b` of a target and `c`, `d` beside the reference; which of them have a handler; whether another way
 *             has a condition
 */
const NUMBER = { type: 'number' };
const refer = (name) => ({ $ref: `#/$defs/${name}` });
const fields = (names) => ({
  type: 'object',
  properties: Object.fromEntries([...names].map((name) => [name, NUMBER])),
});

/** Print a form played with `a` at 0, 1, 2 and 0, whose handlers write their number to `/out`. */
function print(name, schema, handlers, give) {
  const [initial, ...inputs] = [0, 1, 2, 0].map((a, index) => give(a, index + 1));
  console.log(
    JSON.stringify({
      name: `ranked-ways/${name}`,
      schema,
      inject: Object.fromEntries(handlers.map(([at, value]) => [at, [{ write: { '/out': value } }]])),
      initial,
      steps: inputs.map((overwrite) => ({ overwrite })),
    }),
  );
}

const PLACES = { root: '#', p: '#/properties/p', row: '#/properties/r/items' };
const MASKS = [0, 1, 2, 3];
const EARLIER = ['', 'f', 'g', 'fg', 'gf'];

function printTie(place, depth, parent, position, earlier, mask) {
  const nest = (item) => (depth === 1 ? item : { type: 'object', properties: { x: item } });
  const inside = depth === 1 ? '' : '/properties/x';
  const D = nest(fields(position & 1 ? 'af' : 'f'));
  const E = nest(fields(position & 2 ? 'bg' : 'g'));
  const guard = (piece, bit, active) => (mask & bit ? { ...piece, controls: { active } } : piece);
  const allOf = [
    guard(refer('T'), 1, '/a !== 1'),
    refer('D'),
    refer('E'),
    guard(refer('D'), 2, '/a !== 0'),
    ...(parent === 'direct' ? [{ ...E, ...refer('D') }] : []),
    ...(parent === 'reference' ? [{ ...D, ...refer('E') }] : []),
    ...(parent === 'both' ? [{ ...refer('E'), controls: { active: '/a === 2' } }] : []),
  ];
  const properties = { a: NUMBER, out: NUMBER };
  if (place === 'p') properties.p = { type: 'object', allOf };
  if (place === 'row') properties.r = { type: 'array', items: { type: 'object', allOf } };
  const at = (name, isLast) =>
    `${isLast ? `${PLACES[place]}/allOf/4` : `#/$defs/${name === 'f' ? 'D' : 'E'}`}${inside}/properties/${name}`;
  const f = [at('f', parent === 'reference'), 1];
  const g = [at('g', parent === 'direct'), 2];
  print(
    ['tie', place, depth, parent, position, earlier || '_', mask].join('/'),
    {
      type: 'object',
      properties,
      $defs: { D, E, T: nest(fields(earlier)) },
      ...(place === 'root' && { allOf }),
    },
    parent === 'reference' ? [g, f] : [f, g],
    (a, value) => {
      const own = { f: value, g: value };
      const host = depth === 1 ? own : { x: own };
      return { a, ...{ root: host, p: { p: host }, row: { r: [host] } }[place] };
    },
  );
}

function printInterleave(names, beside, handled, mode) {
  const both = { ...fields(beside), ...refer('D') };
  const piece = (content, isFirst) => {
    const more = { ...content, controls: { active: '/a === 1' } };
    return isFirst ? [more, both] : [both, more];
  };
  const allOf = {
    always: () => [both],
    turn: () => piece(refer('D'), false),
    first: () => piece(fields([...handled].reverse().join('')), true),
  }[mode]();
  const at = (name) =>
    `${names.includes(name) ? '#/$defs/D' : `#/properties/p/allOf/${mode === 'first' ? 1 : 0}`}/properties/${name}`;
  print(
    ['interleave', names, beside, handled, mode].join('/'),
    {
      type: 'object',
      properties: { a: NUMBER, out: NUMBER, p: { type: 'object', allOf } },
      $defs: { D: fields(names) },
    },
    [...handled].map((name) => [at(name), 'abcd'.indexOf(name) + 1]),
    (a, value) => ({ a, p: { a: value, b: value, c: value, d: value } }),
  );
}

for (const place of Object.keys(PLACES))
  for (const depth of [1, 2])
    for (const parent of ['direct', 'reference', 'pieces', 'both'])
      for (const position of MASKS)
        for (const earlier of EARLIER)
          for (const mask of MASKS) printTie(place, depth, parent, position, earlier, mask);
for (const names of ['ab', 'ba'])
  for (const beside of ['cd', 'dc'])
    for (const handled of ['ac', 'ad', 'bc', 'bd', 'ab', 'cd', 'abcd'])
      for (const mode of ['always', 'turn', 'first']) printInterleave(names, beside, handled, mode);
