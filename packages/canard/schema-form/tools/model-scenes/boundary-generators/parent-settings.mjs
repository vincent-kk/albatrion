/**
 * Print the forms of the origin `parent-settings`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/parent-settings.mjs`. A field gives its children settings (`controls.fields`), and the
 * forms ask which setting wins, from where its paths are read, and when it applies. The table keeps the full product.
 *
 * place    where the field is that gives them; `recursive` gives them to each level of a definition
 * author   which declaration of the field states them. The model wants the child declared in the same one
 * setting  what it gives the child `p`
 * own      what the child states itself
 * held     what the form opens with at the child
 */
const N = { type: 'number' };
const PLACES = {
  property: [(o) => ({ o }), (value) => ({ o: value })],
  row: [(o) => ({ r: { type: 'array', items: o } }), (value) => ({ r: [value, { ...value, v: 2 }] })],
  'property of a row': [
    (o) => ({ r: { type: 'array', items: { type: 'object', properties: { o } } } }),
    (value) => ({ r: [{ o: value }, {}] }),
  ],
};
const give = (controls, targets = ['p']) => ({ fields: [{ targets, controls }] });
const AUTHORS = {
  'the field': (controls, p) => [{ type: 'object', properties: { v: N, p }, controls }],
  'a piece': (controls, p) => [{ type: 'object', properties: { v: N, p }, allOf: [{ controls, properties: { p: {} } }] }],
  'a piece under a condition': (controls, p) => [
    { type: 'object', properties: { v: N, p }, allOf: [{ controls: { active: '/on !== 1', ...controls }, properties: { p: {} } }] },
  ],
  'a piece that declares the child': (controls, p) => [
    { type: 'object', properties: { v: N }, allOf: [{ controls: { active: '/on !== 1', ...controls }, properties: { p } }] },
  ],
  'the definition': (controls, p) => [{ $ref: '#/$defs/D' }, { type: 'object', properties: { v: N, p }, controls }],
  'the definition and the place': (controls, p) => [
    { $ref: '#/$defs/D', controls: give({ default: 9 }), properties: { p: {} } },
    { type: 'object', properties: { v: N, p }, controls },
  ],
  'a piece that refers to it': (controls, p) => [
    { type: 'object', properties: { v: N, p }, allOf: [{ $ref: '#/$defs/D', controls: { active: '/on !== 1' } }] },
    { type: 'object', properties: { p: {} }, controls },
  ],
  'two pieces': (controls, p) => [
    {
      type: 'object',
      properties: { v: N, p },
      allOf: [
        { controls: { active: '/on !== 1', ...controls }, properties: { p: {} } },
        { controls: { active: '/on !== 2', ...give({ default: 7 }) }, properties: { p: {} } },
      ],
    },
  ],
};
const SETTINGS = {
  'a default': { default: 5 },
  'a formula': { derived: './v + 5' },
  'a formula of the field around it': { derived: '../on + 1' },
  'a formula of the form': { derived: '/on + 3' },
  'an empty formula': { derived: '' },
  'a condition': { active: './v === 1' },
  'a condition and a formula': { active: './v !== 3', derived: './v * 2' },
  'a condition and a default': { active: './v === 1', default: 5 },
};
const OWN = {
  nothing: {},
  'a default': { default: 3 },
  'a formula': { controls: { derived: '../v + 1' } },
  'a condition': { controls: { active: '../v !== 2' } },
};
const print = (name, schema, initial, steps, inject = {}) =>
  console.log(JSON.stringify({ name: 'parent-settings/' + name.join('/'), schema, initial, steps, inject }));

for (const [place, [lay, hold]] of Object.entries(PLACES))
  for (const [author, write] of Object.entries(AUTHORS))
    for (const [setting, controls] of Object.entries(SETTINGS))
      for (const [own, stated] of Object.entries(OWN))
        for (const [held, value] of Object.entries({ nothing: { v: 1 }, 'a value': { v: 1, p: 2 } })) {
          const [o, D] = write(give(controls), { ...N, ...stated });
          print(
            [place, author, setting, own, held],
            { type: 'object', properties: { on: N, ...lay(o) }, ...(D && { $defs: { D } }) },
            { on: 0, ...hold(value) },
            [
              { set: ['on', 1] },
              { set: ['on', 2] },
              { merge: hold({ v: 2 }) },
              { merge: hold({ v: 1 }) },
              { merge: hold({ v: 3, p: 4 }) },
              ...(place === 'property' ? [] : [{ remove: ['r', 0] }, { push: ['r', {}] }]),
            ],
          );
        }

const TYPES = { text: { type: 'string' }, object: { type: 'object', properties: { x: N } }, list: { type: 'array', items: N } };
const GIVEN = { text: ['7', './v'], object: [{}, './v'], list: [[], './v'] };
for (const [type, p] of Object.entries(TYPES))
  for (const [setting, controls] of Object.entries({
    'a default': { default: GIVEN[type][0] },
    'a condition': { active: './v === 1' },
    ...(type === 'text' && { 'a formula': { derived: GIVEN.text[1] } }),
  }))
    for (const [held, kept] of Object.entries({ nothing: {}, text: { p: 'a' }, object: { p: { x: 1, z: 2 } }, list: { p: [1] }, null: { p: null } }))
      for (const second of [undefined, 'q'])
        print(
          ['types', type, setting, held, second ? 'two children' : 'one child'],
          {
            type: 'object',
            properties: { on: N, o: { type: 'object', properties: { v: N, p, ...(second && { q: p }) }, controls: give(controls, second ? ['p', 'q'] : ['p']) } },
          },
          { on: 0, o: { v: 1, ...kept } },
          [{ merge: { o: { v: 2 } } }, { merge: { o: { v: 1 } } }, { overwrite: { on: 1, o: { v: 1 } } }, { overwrite: { on: 1 } }],
        );

// Which of several branches that nothing chooses gives the child something depends on what each of them is.
const BRANCH_TYPES = { '': {}, object: { type: 'object' }, null: { type: 'null' }, 'object or null': { type: ['object', 'null'] }, text: { type: 'string' } };
const BESIDE = {
  nothing: () => [],
  'one with the child': (p) => [{ properties: { p } }],
  'one with another child': () => [{ properties: { q: N } }],
  'one of an object with the child': (p) => [{ type: 'object', properties: { p } }],
  'one that gives it as well': (p) => [{ properties: { p }, controls: give({ default: 6 }) }],
};
const WHERE = {
  'the branch': (controls, p) => ({ properties: { p }, controls }),
  'a piece of the branch': (controls, p) => ({ allOf: [{ properties: { p }, controls }] }),
  'a piece beside the child': (controls, p) => ({ properties: { p }, allOf: [{ properties: { p: {} }, controls }] }),
};
for (const keyword of ['oneOf', 'anyOf'])
  for (const [where, write] of Object.entries(WHERE))
    for (const [kind, type] of Object.entries(BRANCH_TYPES))
      for (const [beside, others] of Object.entries(BESIDE))
        for (const [setting, controls] of Object.entries({
          'a default': { default: 5 },
          'a formula': { derived: './v + 5' },
          'a condition': { active: './v === 1' },
          nothing: undefined,
        }))
          for (const base of ['absent', 'declared']) {
            // No branch gives the child then, and an entry for it is an error of the author (`CHILDREN_TARGET_NOT_FOUND`).
            if (base === 'absent' && controls && ['null', 'text'].includes(kind) && ['nothing', 'one with another child'].includes(beside)) continue;
            print(
              ['branches', keyword, where, kind || 'no type', beside, setting, 'the child is ' + base + ' outside'],
              {
                type: 'object',
                properties: {
                  on: N,
                  o: {
                    type: ['object', 'null'],
                    properties: { v: N, ...(base === 'declared' && { p: N }) },
                    [keyword]: [{ ...type, ...write(controls ? give(controls) : {}, controls ? N : { ...N, default: 5 }) }, ...others(N)],
                  },
                },
              },
              { on: 0, o: { v: 1 } },
              [{ merge: { o: { v: 2 } } }, { merge: { o: { v: 1, p: 3 } } }, { overwrite: { on: 1, o: null } }, { overwrite: { on: 1, o: { v: 1 } } }],
            );
          }

// The condition of an author that is closed, or gives no children, says nothing of what lies below the child.
const CONTAINERS = {
  object: [{ type: 'object', properties: { x: N } }, { x: 2 }, { x: '3', k: 1 }],
  list: [{ type: 'array', items: N }, [2], ['3', 4]],
  'object with settings': [{ type: 'object', properties: { x: N, y: N }, controls: give({ default: 7 }, ['y']) }, { x: 2 }, { x: '3' }],
  'object with a condition': [{ type: 'object', properties: { w: N, x: N }, controls: give({ active: './w === 1' }, ['x']) }, { w: 1, x: 2 }, { w: 2, x: '3' }],
  rows: [{ type: 'array', items: { type: 'object', properties: { x: N } } }, [{ x: 2 }], [{}, { x: '3' }]],
};
const CLOSED = {
  'a closed piece': (p, controls) => ({ properties: { v: N, p }, allOf: [{ properties: { p }, controls: { active: './v === 1', ...controls } }] }),
  'a piece in a closed piece': (p, controls) => ({
    properties: { v: N, p },
    allOf: [{ controls: { active: './v === 1' }, allOf: [{ properties: { p }, controls }] }],
  }),
  'a closed reference': (p, controls) => ({ properties: { v: N, p }, allOf: [{ $ref: '#/$defs/D', controls: { active: './v === 1' } }], defs: { D: { properties: { p }, controls } } }),
  'a branch for null': (p, controls) => ({ properties: { v: N, p }, oneOf: [{ type: 'null', properties: { p }, controls }] }),
  'a chosen branch': (p, controls) => ({
    properties: { v: N, p },
    controls: { discriminator: 'v' },
    oneOf: [{ properties: { v: { const: 1 }, p }, controls }, { properties: { v: { const: 2 }, p } }],
  }),
  'the field and a closed piece': (p, controls) => ({ properties: { v: N, p }, controls: give({ active: './v !== 3' }), allOf: [{ properties: { p }, controls: { active: './v === 1', ...controls } }] }),
};
for (const [author, write] of Object.entries(CLOSED))
  for (const [kind, [p, held, next]] of Object.entries(CONTAINERS))
    for (const [condition, active] of Object.entries({ never: './v === 9', 'while on': '../on === 1', 'with the child': './v === 1' }))
      for (const place of ['object', 'row']) {
        // The model knows a tag by the name `kind` alone.
        const rename = (value) => (author === 'a chosen branch' ? JSON.parse(JSON.stringify(value).replaceAll('"v"', '"kind"').replaceAll('/v ', '/kind ')) : value);
        const { defs, ...o } = write(p, give({ active }));
        const own = { type: ['object', 'null'], ...o };
        const hold = (value) => (place === 'row' ? { r: [value, { v: 2, p: held }] } : { o: value });
        print(
          ['closed authors', author, kind, 'shown ' + condition, place],
          rename({ type: 'object', properties: { on: N, ...(place === 'row' ? { r: { type: 'array', items: own } } : { o: own }) }, ...(defs && { $defs: defs }) }),
          rename({ on: 0, ...hold({ v: 2, p: held }) }),
          rename([
            { merge: { on: 1 } },
            { overwrite: { on: 1, ...hold({ v: 1, p: held }) } },
            { overwrite: { on: 0, ...hold({ v: 1, p: next }) } },
            ...(place === 'row' ? [{ remove: ['r', 0] }, { insert: ['r', 0, { v: 1, p: next }] }, { insert: ['r', 0, { v: 2, p: next }] }] : [{ merge: { o: { v: 2 } } }, { merge: { o: { p: next } } }, { merge: { o: { v: 1 } } }]),
            { merge: { on: 1 } },
          ]),
        );
      }

const LEVEL = (controls, stated) => ({
  type: 'object',
  properties: { v: N, p: { ...N, ...stated }, next: { $ref: '#/$defs/level', controls: { active: '../v === 1' } } },
  controls,
});
for (const [setting, controls] of Object.entries(SETTINGS))
  for (const [own, stated] of Object.entries(OWN))
    for (const target of ['p', 'next'])
      if (target === 'p' || setting === 'a condition')
        print(
          ['recursive', target, setting, own],
          { type: 'object', properties: { on: N, tree: { $ref: '#/$defs/level' } }, $defs: { level: LEVEL(give(controls, [target]), stated) } },
          { on: 0, tree: { v: 1, next: { v: 1, next: { v: 3 } } } },
          [{ set: ['on', 1] }, { merge: { tree: { v: 2 } } }, { merge: { tree: { v: 1, next: { v: 2, p: 9 } } } }, { merge: { tree: { next: { v: 1, next: { v: 1, next: { v: 1 } } } } } }, { merge: { tree: { v: 0 } } }, { merge: { tree: { v: 1 } } }],
        );

for (const [setting, controls] of Object.entries(SETTINGS))
  for (const [written, body] of Object.entries({
    'the child': { '/o/p': 8 },
    'what it reads': { '/o/v': 3 },
    both: { '/o/p': 8, '/o/v': 1 },
    'the field whole': { '/o': { give: { v: 2, p: 6 } } },
    'nothing at the child': { '/o/p': { clear: 1 } },
  }))
    for (const [held, kept] of Object.entries({ nothing: {}, 'a value': { p: 2 } }))
      print(
        ['handler', setting, written, held],
        { type: 'object', properties: { on: N, o: { type: 'object', properties: { v: N, p: N }, controls: give(controls) } } },
        { on: 0, o: { v: 1, ...kept } },
        [{ set: ['on', 1] }, { merge: { o: { v: 2 } } }, { set: ['on', 0] }, { set: ['on', 1] }],
        { '#/properties/on': [{ when: 1, write: body }] },
      );
