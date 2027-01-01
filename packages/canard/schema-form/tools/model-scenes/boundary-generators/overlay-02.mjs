/**
 * Print pairs of forms that differ only by a literal true condition on an unrelated field.
 * Run with node tools/model-scenes/boundary-generators/overlay-02.mjs. Bare choices and
 * static type conflicts stay outside the model table and are checked by the engine tests.
 */
const number = { type: 'number' };
const forms = [];
/** Add a form and the same form with one unrelated literal gate. */
function pair(name, schema, initial, steps) {
  for (const active of [false, true]) {
    const copy = structuredClone(schema);
    if (active)
      copy.properties.idle = { ...number, controls: { active: true } };
    forms.push({
      name: 'overlay-02/' + name + '/' + (active ? 'active' : 'plain'),
      schema: copy,
      initial,
      steps,
    });
  }
}
/** Put one field at a property, list item or tuple position. */
function place(where, field) {
  if (where === 'property') return field;
  return {
    type: 'array',
    ...(where === 'list' ? { items: field } : { prefixItems: [field] }),
  };
}
/** Vary one setting, nesting a formula below the item root. */
function setting(which, index, where) {
  if (which === 'default') return { ...number, default: index + 4 };
  if (which === 'formula') {
    const field = {
      ...number,
      controls: { derived: '/source + ' + (index + 1) },
    };
    return where === 'property'
      ? field
      : { type: 'object', properties: { value: field } };
  }
  if (which === 'output')
    return { type: 'string', options: { omitEmpty: index === 0 } };
  return { type: index === 0 ? 'number' : 'string' };
}
const places = ['property', 'list', 'tuple'];
for (const group of ['allOf', 'oneOf', 'anyOf'])
  for (const tag of group === 'allOf' ? [false] : [false, true])
    for (const where of places)
      for (const which of ['default', 'formula', 'output', 'type'])
        for (const order of ['01', '10'])
          for (const start of ['load', 'write']) {
            draw(group, tag, where, which, order, start);
          }

/** Keep the input sequence identical for both declaration orders and both idle settings. */
function draw(group, tag, where, which, order, start) {
  const pieces = [...order].map(Number).map((index) => ({
    properties: {
      ...(group === 'allOf' ? {} : { kind: { ...number, const: index + 1 } }),
      ['only' + index]: { ...number, default: index + 6 },
      x: place(where, setting(which, index, where)),
      ...(which === 'output'
        ? {
            tail: {
              type: 'array',
              items: { type: 'string' },
              options: { omitTrailingEmpty: index === 0 },
            },
          }
        : {}),
    },
  }));
  const schema = {
    type: 'object',
    properties: { source: number, idle: number },
    ...(tag ? { controls: { discriminator: 'kind' } } : {}),
    [group]: pieces,
  };
  const data = {
    source: 2,
    ...(group === 'allOf' ? {} : { kind: 1 }),
  };
  if (which === 'output') data.tail = ['v', ''];
  if (which === 'default') {
    if (where !== 'property') data.x = [];
  } else if (which !== 'formula' || where !== 'property') {
    const value = which === 'formula' ? {} : which === 'output' ? '' : '3';
    data.x = where === 'property' ? value : [value];
  }
  const steps = start === 'load' ? [] : [{ merge: data }];
  if (which === 'default' && where !== 'property') steps.push({ push: ['x'] });
  steps.push({ set: ['source', 5] });
  if (group !== 'allOf')
    steps.push(
      { set: ['kind', 2] },
      { set: ['kind', 9] },
      { set: ['kind', 1] },
    );
  if (which === 'type' || which === 'output')
    steps.push({ merge: { x: where === 'property' ? '8' : ['8'] } });
  pair(
    [group, tag ? 'tag' : 'bare', where, which, order, start].join('/'),
    schema,
    start === 'load' ? data : {},
    steps,
  );
}
const base = {
  type: 'object',
  properties: { idle: number, source: number },
  allOf: [{ properties: { p: { ...number, default: 3 } } }],
};
pair(
  'only-allOf-tag',
  { ...base, controls: { discriminator: 'kind' } },
  {},
  [],
);
for (const where of places) {
  const pieces = [0, 1].map((index) => ({
    properties: {
      kind: { ...number, const: index + 1 },
      p: place(where, { ...number, default: index + 1 }),
    },
  }));
  pair(
    'mixed/' + where,
    {
      ...base,
      controls: { discriminator: 'kind' },
      allOf: [{ properties: { p: place(where, { ...number, default: 4 }) } }],
      oneOf: pieces,
    },
    { kind: 1, ...(where === 'property' ? {} : { p: [7] }) },
    [{ set: ['kind', 2] }, { set: ['kind', 9] }],
  );
}
for (const where of ['list', 'tuple']) {
  pair(
    'item-root/' + where,
    {
      ...base,
      allOf: [1, 2].map((index) => ({
        properties: {
          p: place(where, {
            ...number,
            controls: { derived: '/source + ' + index },
          }),
        },
      })),
    },
    { source: 2, p: [7] },
    [{ set: ['source', 3] }],
  );
}
for (const [label, extra] of Object.entries({
  both: {
    properties: { ...base.properties, u: { type: ['object', 'array'] } },
  },
  group: { options: { virtual: { group: { fields: ['source'] } } } },
  container: {
    properties: {
      ...base.properties,
      c: { type: 'object', controls: { derived: '/source' } },
    },
  },
  terminal: {
    properties: {
      ...base.properties,
      t: { type: 'array', options: { terminal: true } },
    },
  },
}))
  pair('exception/' + label, { ...base, ...extra }, { source: 2 }, [
    { set: ['source', 4] },
  ]);

for (const form of forms) console.log(JSON.stringify(form));
