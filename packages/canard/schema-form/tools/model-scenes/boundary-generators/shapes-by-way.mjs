/**
 * Print the forms drawn for the origin `shapes-by-way`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/shapes-by-way.mjs`. Two ways bring the rows of a list the same definition, each
 * through an `oneOf` or `anyOf` nothing chooses. While one way is open the definition is the sole declaration of its fields and
 * gives them its settings; while both are, it is not and does not, although nothing else tells the two apart.
 */
const number = { type: 'number' };
const refer = (name, more = {}) => ({ $ref: '#/$defs/' + name, ...more });
const object = (properties) => ({ type: 'object', properties });
/** What the definition states for its field. */
const facets = {
  omit: { type: 'string', options: { omitEmpty: false } },
  blank: { type: 'string', options: { omitEmpty: true }, default: '' },
  formula: { ...number, controls: { derived: '/v + 3' } },
  handler: { ...number, handled: 5 },
  default: { ...number, default: 5 },
};
const holders = {
  row: (use) => ({ type: 'array', items: use }),
  tuple: (use) => ({ type: 'array', prefixItems: [use] }),
};
/** How the two pieces reach the alternative: definitions between them, and what each piece gives the list. */
const routes = {
  list: (hold, keyword) => ({
    defs: { L: hold({ [keyword]: [refer('D')] }) },
    uses: [refer('L'), refer('L')],
  }),
  row: (hold, keyword) => ({
    defs: { S: { type: 'object', [keyword]: [refer('D')] } },
    uses: [hold(refer('S')), hold(refer('S'))],
  }),
  titles: (hold, keyword) => ({
    defs: { S: { type: 'object', [keyword]: [refer('D')] } },
    uses: [hold(refer('S', { title: 'one' })), hold(refer('S', { title: 'two' }))],
  }),
  title: (hold, keyword) => ({
    defs: { S: { type: 'object', [keyword]: [refer('D')] } },
    uses: [hold(refer('S')), hold(refer('S', { title: 'two' }))],
  }),
  below: (hold, keyword) => ({
    defs: { S: object({ q: { type: 'object', [keyword]: [refer('D')] } }) },
    uses: [hold(refer('S')), hold(refer('S', { title: 'two' }))],
  }),
};
/** The condition of each piece. */
const conditions = {
  second: [undefined, '/on === 1'],
  first: ['/on === 1', undefined],
  both: ['/on !== 2', '/on === 1'],
};

for (const [route, make] of Object.entries(routes))
  for (const [holder, hold] of Object.entries(holders))
    for (const keyword of ['oneOf', 'anyOf'])
      for (const [facet, field] of Object.entries(facets))
        for (const [condition, active] of Object.entries(conditions)) {
          const { defs, uses } = make(hold, keyword);
          const schema = {
            ...object({ on: number, v: number, out: number }),
            allOf: uses.map((use, piece) => ({
              ...(active[piece] && { controls: { active: active[piece] } }),
              properties: { p: use },
            })),
            $defs: { D: object({ m: field }), ...defs },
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
          const own = field.type === 'string' ? { m: '' } : {};
          const row = route === 'below' ? { q: own } : own;
          const load = (on, v) => ({ overwrite: { on, v, out: 0, p: [row] } });
          const name = ['shapes-by-way', route, holder, keyword, facet, condition].join('/');
          console.log(
            JSON.stringify({
              name,
              schema: copy,
              initial: { on: 0, v: 1, p: [row] },
              steps: [load(1, 2), load(2, 3), load(0, 4), load(1, 5), { merge: { on: 0 } }, { merge: { on: 1 } }],
              ...(Object.keys(inject).length && { inject }),
            }),
          );
        }
