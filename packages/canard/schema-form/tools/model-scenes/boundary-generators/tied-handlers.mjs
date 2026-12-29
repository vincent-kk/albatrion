/**
 * Print the forms of `tied-handlers` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/tied-handlers.mjs`. Nothing is drawn.
 *
 * Two or three handlers of one rank stand below a recursion and write one address, so the last one tells their order. A
 * definition refers to itself, and what stands beside the reference states the same names in another order. The names of the
 * forms list the kind of recursion, the handlers, how deep the data go, where a field stands that has nothing to do with it,
 * and whether the definition is used or written out at every level (`written`), which has to give the same values.
 */
const NUMBER = { type: 'number' };

/** The names in the definition and beside its reference; a number is what the handler of the name writes. */
const HANDLERS = {
  'two, the target first': [{ go: 0, a: 0, b: 1 }, { b: 0, go: 0, a: 2 }],
  'two, beside first': [{ go: 0, a: 1, b: 0 }, { b: 2, go: 0, a: 0 }],
  'three, two in the target': [{ go: 0, a: 0, b: 1, c: 2 }, { c: 0, b: 0, go: 0, a: 3 }],
  'three, one in the target': [{ go: 0, c: 0, a: 1, b: 0 }, { b: 2, a: 0, c: 3 }],
};
/** How a level holds the next one: what it adds to the schema and to the data. */
const RECURSIONS = {
  property: [(below) => ({ ...below, controls: { active: '../go === 1' } }), (below) => below],
  row: [(below) => ({ type: 'array', items: below }), (below) => [below]],
};
const UNRELATED = { alone: [], before: ['first'], after: ['last'] };

/**
 * Write the names of one level in one declaration so that its handlers run in the order they have in two: by the position of the
 * declaration with the handler, then by the first position of the name, the target before what stands beside it.
 */
function join(target, beside) {
  const sides = [target, beside];
  const places = [...new Set(sides.flatMap(Object.keys))].map((name) => {
    const at = sides.map((names) => Object.keys(names).indexOf(name));
    const [, first] = at.flatMap((index, side) => (index < 0 ? [] : [[index, index * 2 + side]])).sort((a, b) => a[1] - b[1])[0];
    const side = sides.findIndex((names) => names[name]);
    return { name, code: side < 0 ? 0 : sides[side][name], handled: side < 0 ? -1 : at[side], first };
  });
  places.sort((left, right) => left.handled - right.handled || left.first - right.first);
  return Object.fromEntries(places.map(({ name, code }) => [name, code]));
}

function create(recursion, handlers, depth, unrelated, isWritten) {
  const [hold, fill] = RECURSIONS[recursion];
  const [target, beside] = HANDLERS[handlers];
  const inject = {};
  /** Declare names as numbers and note the handlers at their address. */
  const declare = (names, address) =>
    Object.fromEntries(
      Object.entries(names).map(([name, code]) => {
        if (code) inject[`${address}/properties/${name}`] = [{ write: { '/out': code } }];
        return [name, NUMBER];
      }),
    );
  const below = recursion === 'row' ? '/properties/next/items' : '/properties/next';
  const write = (level, address) => ({
    type: 'object',
    properties: {
      ...declare(level ? join(target, beside) : target, address),
      ...(level < depth && { next: hold(write(level + 1, address + below)) }),
    },
  });
  const define = () => ({
    type: 'object',
    properties: {
      ...declare(target, '#/$defs/D'),
      next: hold({ $ref: '#/$defs/D', properties: declare(beside, '#/$defs/D' + below) }),
    },
  });
  /** Fill the levels from the innermost outwards, with other values for each input. */
  const nest = (levels, value) => {
    let data = { go: 0, a: value, b: value, c: value };
    for (let level = 0; level < levels; level++)
      data = { go: 1, a: value, b: value, c: value, next: fill(data) };
    return { p: data };
  };
  const [before, after] = ['before', 'after'].map((side) =>
    side === unrelated ? Object.fromEntries(UNRELATED[side].map((name) => [name, NUMBER])) : {},
  );
  return {
    name: `tied-handlers/${recursion}/${handlers}/${depth}/${unrelated}${isWritten ? '/written' : ''}`,
    schema: {
      type: 'object',
      ...(!isWritten && { $defs: { D: define() } }),
      properties: {
        ...before,
        p: isWritten ? write(0, '#/properties/p') : { $ref: '#/$defs/D' },
        out: NUMBER,
        ...after,
      },
    },
    inject,
    initial: nest(depth, 1),
    steps: [{ overwrite: nest(depth, 2) }, { overwrite: nest(depth - 1, 3) }],
  };
}

for (const recursion of Object.keys(RECURSIONS))
  for (const handlers of Object.keys(HANDLERS))
    for (const depth of [1, 2, 3, 4, 5])
      // Deeper forms take the model seconds each, and what stands beside the recursion does not reach further down.
      for (const unrelated of depth > 3 ? ['alone'] : Object.keys(UNRELATED))
        for (const isWritten of [false, true])
          console.log(JSON.stringify(create(recursion, handlers, depth, unrelated, isWritten)));
