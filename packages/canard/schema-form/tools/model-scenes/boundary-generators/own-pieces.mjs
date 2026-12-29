/**
 * Print the forms drawn for the origin `own-pieces`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/own-pieces.mjs`. A property is written by a definition and beside a reference
 * to it, and either or both state a setting in a piece of the property. A piece follows the declaration it is a piece of,
 * also while another way brings the definition alone.
 */
const number = { type: 'number' };
const nullable = (more) => ({ type: ['object', 'null'], ...more });
const refer = (more = {}) => ({ $ref: '#/$defs/D', ...more });
const when = (active, piece) => ({ controls: { active }, ...piece });
/** What states the setting: the declaration itself, a piece of it, and a piece of the one beside the reference. */
const settings = {
  default: { own: { default: 2 }, target: { default: 4 }, use: { default: 5 } },
  formula: {
    own: { controls: { derived: '/v + 20' } },
    target: { controls: { derived: '/v + 40' } },
    use: { controls: { derived: '/v + 50' } },
  },
  omit: {
    own: { default: '', options: { omitEmpty: true } },
    target: { options: { omitEmpty: false } },
    use: { options: { omitEmpty: false } },
  },
  handler: { own: { handled: 2 }, target: { handled: 4 }, use: { handled: 5 } },
};
/** Where the property lies: how a declaration of it is written from the setting and the pieces, and how it comes again. */
const holders = {
  item: {
    write: (own, pieces) => ({ m: { type: 'array', items: { ...own, ...pieces } } }),
    empty: { m: [] },
    grow: [{ push: [['p', 'm'], 1] }],
  },
  row: {
    write: (own, pieces) => ({
      m: { type: 'array', items: nullable({ properties: { z: own }, ...inField(pieces) }) },
    }),
    empty: { m: [] },
    grow: [{ push: [['p', 'm'], {}] }],
  },
  tuple: {
    write: (own, pieces) => ({
      m: { type: 'array', prefixItems: [nullable({ properties: { z: own }, ...inField(pieces) })] },
    }),
    empty: { m: [{}] },
    grow: [{ merge: { p: null } }, { merge: { p: { m: [{}] } } }],
  },
  level: {
    write: (own, pieces, isTarget) => ({
      m: nullable({
        properties: { z: own, ...(isTarget && { m: refer() }) },
        ...inField(pieces),
      }),
    }),
    empty: { m: { m: null } },
    grow: [{ merge: { p: null } }, { merge: { p: { m: { m: null } } } }],
  },
};
/** The same pieces, each stating the field `z`. The declaration gives its type. */
const inField = ({ allOf }) =>
  allOf ? { allOf: allOf.map((piece) => ({ properties: { z: piece } })) } : {};
/** Which of the two declarations states the setting in a piece. */
const authors = { use: ['use'], target: ['target'], both: ['use', 'target'] };
/** How the two ways stand. */
const shapes = {
  first: (use) => [when('/a === 1', use), when('/b === 1', refer())],
  last: (use) => [when('/b === 1', refer()), when('/a === 1', use)],
  always: (use) => [when('/a === 1', use), refer()],
  chain: (use) => [when('/b === 1', refer()), when('/a === 1', { $ref: '#/$defs/E' }), use],
};

for (const [setting, states] of Object.entries(settings))
  for (const [holder, { write, empty, grow }] of Object.entries(holders))
    for (const [author, stating] of Object.entries(authors))
      for (const [shape, place] of Object.entries(shapes)) {
        // No item takes a formula of its own (`derivedItemRoot`), and a piece of it states no handler.
        if (holder === 'item' && ['formula', 'handler'].includes(setting)) continue;
        const type = setting === 'omit' ? { type: 'string' } : number;
        const piecesOf = (name) => (stating.includes(name) ? { allOf: [states[name]] } : {});
        const use = refer({ properties: write(type, piecesOf('use'), false) });
        const schema = {
          type: 'object',
          properties: { a: number, b: number, v: number, out: number, p: nullable({ allOf: place(use) }) },
          $defs: {
            D: nullable({ properties: write({ ...type, ...states.own }, piecesOf('target'), true) }),
            ...(shape === 'chain' && { E: use }),
          },
        };
        const inject = {};
        /** Move each handler to the table the model reads. */
        const collect = (at, path) => {
          if (typeof at !== 'object' || at === null) return;
          if (at.handled) inject[path] = [{ write: { '/out': at.handled } }];
          delete at.handled;
          for (const [key, child] of Object.entries(at)) collect(child, path + '/' + key);
        };
        const copy = JSON.parse(JSON.stringify(schema));
        collect(copy, '#');
        const steps = [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 1],
        ].flatMap(([a, b], index) => [{ merge: { a, b, v: index + 2, out: 0 } }, ...grow]);
        const name = ['own-pieces', setting, holder, author, shape].join('/');
        const initial = { a: 1, b: 0, v: 1, out: 0, p: empty };
        console.log(
          JSON.stringify({
            name,
            schema: copy,
            initial,
            steps: [...grow, ...steps],
            ...(Object.keys(inject).length && { inject }),
          }),
        );
      }
