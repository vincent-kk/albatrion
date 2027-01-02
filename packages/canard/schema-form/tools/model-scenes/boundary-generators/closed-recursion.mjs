/**
 * Print the forms of the origin `closed-recursion`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/closed-recursion.mjs`. A handler writes below a property that refers to an
 * enclosing definition and has not opened yet, so none of its fields exists when the write is folded. The `spelled` forms
 * hold the same writes without a recursion.
 */
const number = { type: 'number' };
const node = { $ref: '#/$defs/node' };
const inner = { $ref: '#/$defs/inner' };
const object = (properties, more) => ({ type: 'object', properties, ...more });
const orNull = (properties, more) => ({
  type: ['object', 'null'],
  properties,
  ...more,
});
const list = (items) => ({ type: 'array', items });
const print = (name, { properties, $defs, initial, write, steps = [] }) =>
  console.log(
    JSON.stringify({
      name: 'closed-recursion/' + name,
      schema: object({ v: number, ...properties }, $defs && { $defs }),
      initial,
      steps: [{ set: ['v', 1] }, ...steps],
      inject: { '#/properties/v': [{ write }] },
    }),
  );

/** `node` holds `wrap`, which holds a list of `node`, or `node` again under a condition. */
const throughList = (type) => ({
  node: orNull({ wrap: inner }),
  inner: type({ k: number, kids: list(node) }),
});
const throughPiece = (type) => ({
  node: orNull({ wrap: inner }),
  inner: type(
    { k: number },
    {
      allOf: [
        { controls: { active: './k === 1' }, properties: { back: node } },
      ],
    },
  ),
});
const row = [{ wrap: { k: 2 } }];
for (const [kind, type] of Object.entries({ object, nullable: orNull })) {
  const printKind = (name, form) =>
    print(`${kind}/${name}`, { properties: { n: node }, ...form });
  const lists = { $defs: throughList(type), initial: { n: null } };
  printKind('list/number', { ...lists, write: { '/n/wrap/k': 5 } });
  printKind('list/number, object stands', {
    ...lists,
    initial: { n: { wrap: { k: 1 } } },
    write: { '/n/wrap/k': 5 },
  });
  printKind('list/undeclared', { ...lists, write: { '/n/wrap/zz': 5 } });
  printKind('list/rows', {
    ...lists,
    write: { '/n/wrap/kids': { give: row } },
  });
  printKind('list/used twice', {
    ...lists,
    properties: { n: node, m: inner },
    write: { '/n/wrap/k': 5 },
  });
  const pieces = { $defs: throughPiece(type), initial: { n: null } };
  printKind('piece/number', { ...pieces, write: { '/n/wrap/k': 5 } });
  printKind('piece/two levels', {
    ...pieces,
    write: { '/n/wrap/k': 1, '/n/wrap/back/wrap/k': 5 },
  });
}

/** `node` holds itself, under a condition of a piece or of the property. */
const holders = {
  piece: orNull(
    { k: number, go: number },
    {
      allOf: [
        { controls: { active: './go === 1' }, properties: { wrap: node } },
      ],
    },
  ),
  property: orNull({
    k: number,
    go: number,
    wrap: { ...node, controls: { active: '../go === 1' } },
  }),
};
for (const [name, holder] of Object.entries(holders)) {
  const form = { properties: { n: node }, $defs: { node: holder } };
  const write = { '/n/wrap/k': 5 };
  print(`itself/${name}/null`, { ...form, initial: { n: null }, write });
  print(`itself/${name}/opened by the write`, {
    ...form,
    initial: { n: null },
    write: { '/n/go': 1, ...write },
  });
  print(`itself/${name}/stands as null`, {
    ...form,
    initial: { n: { go: 1, wrap: null } },
    write,
  });
  print(`itself/${name}/opens later`, {
    ...form,
    initial: { n: { k: 1 } },
    write,
    steps: [{ set: [['n', 'go'], 1] }],
  });
}

const whole = {
  properties: { n: node },
  $defs: throughList(object),
  initial: { n: null },
};
print('whole/wrap', {
  ...whole,
  write: { '/n/wrap': { give: { kids: row } } },
});
print('whole/all', {
  ...whole,
  write: { '/n': { give: { wrap: { kids: row } } } },
});
print('whole/null rows', {
  ...whole,
  write: { '/n/wrap/kids': { give: [null] } },
});
print('whole/number and rows', {
  ...whole,
  write: { '/n/wrap/k': 4, '/n/wrap/kids': { give: [null, null] } },
});
print('whole/empty list', {
  ...whole,
  write: { '/n/wrap/kids': { give: [] } },
});

const spelled = (name, n, write, initial = { n: null }) =>
  print('spelled/' + name, { properties: { n }, write, initial });
const numbers = list(number);
spelled('one level', orNull({ kids: numbers }), { '/n/kids': { give: [1] } });
spelled(
  'one level, object stands',
  object({ kids: numbers }),
  { '/n/kids': { give: [1] } },
  {},
);
spelled('two levels', orNull({ wrap: object({ kids: numbers }) }), {
  '/n/wrap/kids': { give: [1] },
});
spelled(
  'two levels, inner null',
  object({ wrap: orNull({ kids: numbers }) }),
  { '/n/wrap/kids': { give: [1] } },
  { n: { wrap: null } },
);
spelled('object', orNull({ wrap: object({ o: object({ k: number }) }) }), {
  '/n/wrap/o': { give: { k: 1 } },
});
spelled('number', orNull({ wrap: object({ k: number }) }), { '/n/wrap/k': 1 });
spelled(
  'three levels',
  orNull({ a: object({ b: object({ kids: numbers }) }) }),
  { '/n/a/b/kids': { give: [1] } },
);
