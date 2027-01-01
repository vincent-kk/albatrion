/**
 * Print the forms of `several-kinds` of the boundary table, one JSON object a line, without the answers of the model:
 * `node several-kinds.mjs`. One declaration states several kinds in its `type`, of which one has children, and the value turns
 * between them.
 *
 * types      what the declaration states, in its order
 * children   what it writes for each container it states: plain fields, fields with a default, or nothing
 * inside     what holds the field: an object, a row, a nested object, a level of a recursion, a row of one, or nothing, where the form
 *            itself is of several kinds
 * beside     what else the field has: nothing, a condition around it, a condition on it, a piece that states one of its kinds, a
 *            handler, a formula that reads a name of the object, or a piece of the form that only adds to its children (`overlay`), also
 *            beside a condition on the field (`active and overlay`)
 * loaded     the value at first
 *
 * `untyped` is a field that writes rows and names without a type, beside a piece that states several kinds under a condition.
 *
 * `root` is the form of one kind, or of open branches, that is given what it cannot read.
 */
const number = { type: 'number' };
const TYPES = {
  'object, number': ['object', 'number'],
  'number, object': ['number', 'object'],
  'object, list': ['object', 'array'],
  'list, text': ['array', 'string'],
  'object, list, number': ['object', 'array', 'number'],
  'object, number, null': ['object', 'number', 'null'],
  'list, null, boolean': ['array', 'null', 'boolean'],
};
const CHILDREN = {
  plain: { object: { properties: { x: number } }, array: { items: number } },
  default: {
    object: { properties: { x: { ...number, default: 4 } } },
    array: { items: { type: 'object', properties: { y: { ...number, default: 6 } } } },
  },
  none: { object: {}, array: {} },
};
const NODE = { $ref: '#/$defs/node' };
const PATHS = {
  form: '#/properties/p',
  row: '#/properties/r/items/properties/p',
  object: '#/properties/o/properties/p',
  recursion: '#/$defs/node/properties/p',
  'row of a recursion': '#/$defs/node/properties/p',
};
const HOLDERS = {
  form: { at: '/p', empty: {}, declare: (fields) => fields, hold: (p) => ({ p }) },
  row: {
    at: '/r/0/p',
    empty: { r: [{}] },
    declare: (properties) => ({ r: { type: 'array', items: { type: 'object', properties } } }),
    hold: (p) => ({ r: [{ p }] }),
  },
  object: {
    at: '/o/p',
    empty: { o: {} },
    declare: (properties) => ({ o: { type: 'object', properties } }),
    hold: (p) => ({ o: { p } }),
  },
  recursion: {
    at: '/n/next/p',
    // The recursion ends where null is written.
    empty: { n: { next: { next: null } } },
    declare: () => ({ n: NODE }),
    define: (properties) => ({ node: { type: ['object', 'null'], properties: { ...properties, next: NODE } } }),
    hold: (p) => ({ n: { next: { p, next: null } } }),
  },
  'row of a recursion': {
    at: '/n/0/next/0/p',
    empty: { n: [{ next: [{}] }] },
    declare: () => ({ n: { type: 'array', items: NODE } }),
    define: (properties) => ({ node: { type: 'object', properties: { ...properties, next: { type: 'array', items: NODE } } } }),
    hold: (p) => ({ n: [{ next: [{ p }] }] }),
  },
};
const ACTIVE = { controls: { active: '/g === 1' } };
const LOADED = { nothing: undefined, number: 1, object: { x: 2 }, list: [3] };
const TURNS = [1, { x: 2 }, [3], 'a', null, { x: 5, z: 1 }, true, [{ y: 1 }], 7];
const HIDE = [{ set: ['g', 0] }, { merge: { g: 0 } }, { set: ['g', 1] }];

/** The model takes a whole object at the form itself only while the form is one, so the form turns to the other kinds. */
const ROOT_TURNS = TURNS.filter((next) => next?.constructor !== Object).map(
  (next) => ({ set: [[], next] }),
);
const print = (form) => console.log(JSON.stringify(form));
const write = (types, children) =>
  Object.assign({ type: types }, ...types.map((type) => children[type]));

/** What a piece of the form adds to the children of the field, for the first container its types name. */
const OVERLAYS = {
  object: { properties: { x: { title: 'T' }, y: number } },
  array: { items: { title: 'T' } },
};

for (const [names, types] of Object.entries(TYPES))
  for (const [written, children] of Object.entries(CHILDREN)) {
    const field = write(types, children);
    const container = types.find((type) => children[type]);
    for (const [inside, { at, empty, declare, define, hold }] of Object.entries(HOLDERS))
      for (const beside of ['none', 'around', 'active', 'piece', 'handler', 'formula'])
        for (const [loaded, value] of Object.entries(LOADED)) {
          const p = {
            none: field,
            around: { allOf: [{ ...field, ...ACTIVE }] },
            active: { ...field, ...ACTIVE },
            piece: { ...field, allOf: [{ type: container, ...ACTIVE }] },
            handler: field,
            formula: field,
          }[beside];
          const see = { ...number, controls: { derived: `${at}/x + 1` } };
          print({
            name: ['several-kinds', names, written, inside, beside, loaded].join('/'),
            schema: {
              type: 'object',
              properties: { g: number, ...declare({ p }), ...(beside === 'formula' && { see }) },
              ...(define && { $defs: define({ p }) }),
            },
            initial: { g: 1, ...(value === undefined ? empty : hold(value)) },
            steps: [
              ...TURNS.map((next) => ({ merge: hold(next) })),
              ...(beside === 'around' || beside === 'active' || beside === 'piece' ? HIDE : []),
            ],
            ...(beside === 'handler' && { inject: { [PATHS[inside]]: [{ write: { '/copy': { seen: 1 } } }] } }),
          });
        }
    if (written !== 'none')
      for (const beside of ['overlay', 'active and overlay'])
        for (const [loaded, value] of Object.entries(LOADED))
          print({
            name: ['several-kinds', names, written, 'form', beside, loaded].join('/'),
            schema: {
              type: 'object',
              properties: { g: number, p: beside === 'overlay' ? field : { ...field, controls: { active: '/g !== 2' } } },
              allOf: [{ ...ACTIVE, properties: { p: OVERLAYS[container] } }],
            },
            initial: { g: 1, ...(value !== undefined && { p: value }) },
            steps: [...TURNS.map((p) => ({ merge: { p } })), ...HIDE, { set: ['g', 2] }, { merge: { p: { x: 9, y: 8 } } }, { set: ['g', 1] }],
          });
    for (const [loaded, value] of Object.entries(LOADED))
      for (const beside of ['none', 'handler'])
        if (value !== undefined)
          print({
            name: ['several-kinds', names, written, 'the form itself', beside, loaded].join('/'),
            schema: field,
            initial: value,
            steps: ROOT_TURNS,
            ...(beside === 'handler' && { inject: { '#': [{ write: { '/copy': 1 } }] } }),
          });
  }

for (const [names, types] of Object.entries(TYPES))
  for (const inside of ['form', 'row', 'object'])
    for (const [loaded, value] of Object.entries(LOADED)) {
      const { empty, declare, hold } = HOLDERS[inside];
      const p = {
        properties: { x: number },
        items: number,
        allOf: [{ type: types, ...ACTIVE }],
      };
      const turns = TURNS.map((next) => ({ merge: hold(next) }));
      print({
        name: ['several-kinds', names, 'untyped', inside, loaded].join('/'),
        schema: { type: 'object', properties: { g: number, ...declare({ p }) } },
        initial: { g: 1, ...(value === undefined ? empty : hold(value)) },
        steps: [...turns, ...HIDE, { set: ['g', 0] }, ...turns.slice(0, 4), { set: ['g', 1] }],
      });
    }

const object = { type: 'object', properties: { x: number } };
const list = { type: 'array', items: number };
const ROOTS = {
  object,
  'object default': { type: 'object', properties: { x: { ...number, default: 4 } } },
  list,
  'object or text': { oneOf: [object, { type: 'string' }] },
  'text or object': { anyOf: [{ type: 'string' }, object] },
  'object or list': { oneOf: [object, list] },
  'list or number': { anyOf: [list, number] },
  'object, list or text': { oneOf: [object, list, { type: 'string' }] },
};
for (const [root, schema] of Object.entries(ROOTS))
  for (const [loaded, value] of Object.entries({ number: 1, object: { x: 2 }, list: [3], text: 'a', null: null }))
    print({
      name: ['several-kinds', 'root', root, loaded].join('/'),
      schema,
      initial: value,
      steps: ROOT_TURNS,
    });
