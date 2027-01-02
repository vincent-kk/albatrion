/**
 * Print the forms drawn for the origin `handlers-by-way`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/handlers-by-way.mjs`. Two handlers of one object write one address, so the
 * later one stays. One belongs to a definition or a piece of it, the other to what stands beside a reference to it, and
 * several ways bring the definition. The object is a row, a level of a recursion or neither.
 */
const number = { type: 'number' };
const nullable = (more) => ({ type: ['object', 'null'], ...more });
const refer = (name, more = {}) => ({ $ref: '#/$defs/' + name, ...more });
const when = (active, piece) => ({ controls: { active }, ...piece });
/** Where the object lies: what gives it some fields, what it holds at first, and how it comes again. */
const holders = {
  row: {
    give: (properties) => ({ m: { type: 'array', items: { type: 'object', properties } } }),
    value: (fields) => ({ m: [fields] }),
  },
  tuple: {
    give: (properties) => ({ m: { type: 'array', prefixItems: [{ type: 'object', properties }] } }),
    value: (fields) => ({ m: [fields] }),
  },
  level: {
    give: (properties, isTarget) => ({
      m: nullable({ properties: { ...properties, ...(isTarget && { m: refer('D') }) } }),
    }),
    value: (fields) => ({ m: { ...fields, m: null } }),
  },
  plain: {
    give: (properties) => ({ m: { type: 'object', properties } }),
    value: (fields) => ({ m: fields }),
  },
};
/** The fields of the target, of a piece of it, of what stands beside the reference, and of a piece beside it. */
const fields = {
  target: { D: ['z'], beside: ['y'] },
  second: { D: ['h', 'z'], beside: ['y'] },
  later: { D: ['z'], beside: ['h', 'y'] },
  piece: { D: ['h'], pieceOfD: ['z'], beside: ['y'] },
  pieces: { D: ['h'], pieceOfD: ['z'], beside: ['h'], pieceBeside: ['y'] },
  shared: { D: ['h', 'z'], pieceOfD: ['z'], beside: ['z'], pieceBeside: ['z', 'y'] },
  apart: { D: ['h'], pieceOfD: ['z'], beside: ['x'], pieceBeside: ['y'] },
};
/** How another way brings the target. */
const shapes = {
  beside: (use) => ({ properties: { p: { ...use, allOf: [...(use.allOf ?? []), when('/a === 1', refer('D'))] } } }),
  after: (use) => ({ properties: { p: nullable({ allOf: [use, when('/a === 1', refer('D'))] }) } }),
  before: (use) => ({ properties: { p: nullable({ allOf: [when('/a === 1', refer('D')), use] }) } }),
  chain: (use) => ({
    properties: { p: nullable({ allOf: [when('/a === 1', refer('D')), refer('E'), when('/b === 1', refer('D'))] }) },
    $defs: { E: use },
  }),
};

for (const [holder, { give, value }] of Object.entries(holders))
  for (const [field, names] of Object.entries(fields))
    for (const [shape, place] of Object.entries(shapes)) {
      const inject = {};
      let written = 0;
      /** Give an object some fields, each with a handler that writes a number of its own. */
      const state = (list, isTarget) =>
        list && give(Object.fromEntries(list.map((name) => [name, { ...number, handled: name !== 'h' }])), isTarget);
      const target = {
        ...nullable({ properties: state(names.D, true) }),
        ...(names.pieceOfD && { allOf: [when('/b !== 2', { properties: state(names.pieceOfD) })] }),
      };
      const use = refer('D', {
        properties: state(names.beside),
        ...(names.pieceBeside && { allOf: [when('/b !== 3', { properties: state(names.pieceBeside) })] }),
      });
      const { properties, $defs, ...more } = place(use);
      const schema = {
        type: 'object',
        properties: { a: number, b: number, out: number, ...properties },
        ...more,
        $defs: { D: target, ...$defs },
      };
      const collect = (at, path) => {
        if (typeof at !== 'object' || at === null) return;
        if (at.handled) inject[path] = [{ write: { '/out': ++written } }];
        delete at.handled;
        for (const [key, child] of Object.entries(at)) collect(child, path + '/' + key);
      };
      const copy = JSON.parse(JSON.stringify(schema));
      collect(copy, '#');
      const write = (a, b, v) => ({ a, b, p: value({ h: v, x: v, y: v, z: v }) });
      const steps = [
        [1, 0, 2],
        [0, 1, 3],
        [0, 2, 4],
        [0, 3, 5],
        [1, 1, 6],
      ].map((each) => ({ overwrite: write(...each) }));
      const name = ['handlers-by-way', holder, field, shape].join('/');
      console.log(JSON.stringify({ name, schema: copy, initial: write(0, 0, 1), steps, inject }));
    }
