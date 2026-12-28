/**
 * Print the forms for the origin `gated-shapes`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/gated-shapes.mjs [table|rest]`. Without an argument both parts are printed.
 * `boundary-answers.jsonl` holds the part `table`: every recursion without a handler, and every handler beside a condition
 * that reads an undeclared key. The part `rest` holds the handlers beside a declared key and those inside a recursion; it
 * is compared outside the repository.
 *
 * Every small form in which a condition meets a handler or a recursion. A name lists the choices in this order:
 * - `inject` / `recursion` / `both`: what the condition meets;
 * - the condition: `field` states it on the field, `fragment` on a fragment of the object that holds the field, `root` on a
 *   fragment of the root, which declares the way down to the field;
 * - `property` / `list`: the object that holds the field is a property or a row; a recursion goes through that kind too;
 * - `inside` / `outside`: the key `x` the condition reads is in that object or at the root;
 * - `undeclared` / `declared`: whether the schema declares `x`;
 * - for a handler, where it is (`plain`: on a field without a condition, `gated`: on the conditional field) and what it
 *   writes (`target`, `key`, `undeclared`, `whole`); for a recursion, the conditional field (`value`: a number beside the
 *   next level, `next`: the next level);
 * - `written` / `reversed`: the order of the declared names;
 * - `load` / `write`: whether the first values are loaded or written into an empty form.
 * A fragment whose condition is `./x === 1` is printed a second time under `if-reading/`, whose forms the tests give to
 * the engine with an `if`.
 */
const number = { type: 'number' };
const when = (condition) => ({ controls: { active: condition } });
const object = (properties, more) => ({ type: 'object', properties, ...more });

/** Where a condition is stated and where its key is. A fragment of the root can read only a key of the root as `./x`. */
const CONDITIONS = [
  ['field', 'inside'],
  ['field', 'outside'],
  ['fragment', 'inside'],
  ['fragment', 'outside'],
  ['root', 'outside'],
];
const KINDS = ['property', 'list'];
const KEYS = ['undeclared', 'declared'];
const ORDERS = ['written', 'reversed'];
const STARTS = ['load', 'write'];

/** Reverse the declared names of every object of a schema. */
function reverse(schema) {
  if (Array.isArray(schema)) return schema.map(reverse);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => {
      if (key !== 'properties') return [key, reverse(value)];
      const names = Object.entries(value).map(([name, inner]) => [
        name,
        reverse(inner),
      ]);
      return [key, Object.fromEntries(names.reverse())];
    }),
  );
}

/**
 * State a conditional field.
 * @returns What the object that holds the field declares, and the fragment of the root, if the condition is there.
 */
function gate(condition, place, name, field, wrap) {
  const isInside = place === 'inside';
  if (condition === 'field')
    return {
      names: { [name]: { ...field, ...when((isInside ? '../x' : '/x') + ' === 1') } },
    };
  if (condition === 'fragment')
    return {
      names: {},
      allOf: [
        { ...when((isInside ? './x' : '/x') + ' === 1'), properties: { [name]: field } },
      ],
    };
  return {
    names: {},
    root: [{ ...when('./x === 1'), properties: wrap({ [name]: field }) }],
  };
}

const forms = { table: [], rest: [] };
function add(part, name, form, isIf) {
  forms[part].push({ name: 'gated-shapes/' + name, ...form });
  if (isIf) forms[part].push({ name: 'if-reading/gated-shapes/' + name, ...form });
}

/** Handlers: an object `box` or the rows `rows` with a number `a` and the conditional number `t`. */
function printHandlers() {
  for (const [condition, place] of CONDITIONS)
    for (const kind of KINDS)
      for (const key of KEYS)
        for (const site of ['plain', 'gated'])
          for (const write of ['target', 'key', 'undeclared', 'whole'])
            for (const order of ORDERS)
              for (const start of STARTS) {
                const isList = kind === 'list';
                const isInside = place === 'inside';
                const name = isList ? 'rows' : 'box';
                const hold = (inner) => ({
                  [name]: isList ? { type: 'array', items: inner } : inner,
                });
                const { names, allOf, root } = gate(condition, place, 't', number, (inner) =>
                  hold(object(inner)),
                );
                const x = key === 'declared' ? { x: number } : {};
                const written = {
                  ...object({
                    go: number,
                    m: number,
                    ...(!isInside && x),
                    ...hold(object({ a: number, ...(isInside && x), ...names }, allOf && { allOf })),
                  }),
                  ...(root && { allOf: root }),
                };
                const schema = order === 'reversed' ? reverse(written) : written;

                const at = '/' + name + (isList ? '/0' : '');
                const keyAt = isInside ? at + '/x' : '/x';
                const held = (a, t, value) => ({ a, ...(isInside && { x: value }), t });
                const given = { ...held(6, 7, 1), z: 8 };
                const writes = {
                  target: site === 'plain' ? { [at + '/t']: 5 } : { '/m': 5 },
                  key: { [keyAt]: site === 'plain' ? 1 : 2 },
                  undeclared: { [isInside ? at + '/u' : '/u']: 5 },
                  whole: { ['/' + name]: { give: isList ? [given] : given } },
                };
                const holder = '/properties/' + name + (isList ? '/items' : '');
                const sites = {
                  field: '#' + holder + '/properties/t',
                  fragment: '#' + holder + '/allOf/0/properties/t',
                  root: '#/allOf/0' + holder + '/properties/t',
                };
                const inject = {
                  [site === 'plain' ? '#/properties/go' : sites[condition]]: [
                    { when: site === 'plain' ? 1 : 4, write: writes[write] },
                  ],
                };

                const whole = (value, a, t) => ({
                  ...(!isInside && { x: value }),
                  [name]: isList ? [held(a, t, value)] : held(a, t, value),
                });
                /** Turn the condition without a value for the conditional field. A new row alone brings an undeclared key. */
                const turn = (value) => {
                  if (!isInside) return { merge: { x: value } };
                  if (!isList) return { merge: { box: { x: value } } };
                  if (key === 'declared') return { set: [['rows', 0, 'x'], value] };
                  return { set: ['rows', [{ a: 3, x: value }]] };
                };
                const more = isList
                  ? [{ insert: ['rows', 0, held(9, 4, 1)] }, { remove: ['rows', 0] }]
                  : [];
                const course = [
                  turn(2),
                  { set: ['go', 0] },
                  { set: ['go', 1] },
                  turn(1),
                  ...more,
                  { merge: whole(1, 2, 4) },
                  { merge: whole(2, 3, 4) },
                  turn(1),
                ];
                const form = {
                  schema,
                  inject,
                  ...(start === 'load'
                    ? { initial: { go: 0, ...whole(1, 1, 4) }, steps: [{ set: ['go', 1] }, ...course] }
                    : { initial: {}, steps: [{ merge: { go: 1, ...whole(1, 1, 4) } }, ...course] }),
                };
                // The family `injects` draws conditions that read a declared key.
                add(
                  key === 'undeclared' ? 'table' : 'rest',
                  ['inject', condition, kind, place, key, site, write, order, start].join('/'),
                  form,
                  condition === 'root' || (condition === 'fragment' && isInside),
                );
              }
}

/**
 * Recursions: `tree` with a number `v`, the number `h` and the next level `next`, one of them conditional.
 * @param {string | undefined} write - What a handler on `v`, inside every level, writes, or undefined for no handler.
 */
function printRecursions(write) {
  for (const [condition, place] of CONDITIONS)
    for (const kind of KINDS)
      for (const key of KEYS)
        for (const gated of ['value', 'next'])
          for (const order of ORDERS)
            for (const start of STARTS) {
              const isList = kind === 'list';
              const isInside = place === 'inside';
              const reference = { $ref: '#/$defs/node' };
              const next = isList ? { type: 'array', items: reference } : reference;
              // Nothing but its own condition ends a recursion through a property, unless the property takes null.
              const isEndedByGate = isInside && gated === 'next';
              const type = isList || isEndedByGate ? 'object' : ['object', 'null'];
              const x = key === 'declared' ? { x: number } : {};
              const isRoot = condition === 'root';
              const isValue = gated === 'value';
              // A fragment of the root cannot reach every level: it declares `h` of the first level, or the whole `tree`.
              const { names, allOf, root } = isRoot
                ? gate(condition, place, 'tree', isValue ? object({ h: number }) : reference, (inner) => inner)
                : gate(condition, place, isValue ? 'h' : 'next', isValue ? number : next);
              const node = {
                type,
                properties: {
                  v: { ...number },
                  ...(isInside && x),
                  ...(!isValue && !isRoot && { h: number }),
                  ...names,
                  ...((isValue || isRoot) && { next }),
                },
                ...(allOf && { allOf }),
              };
              const written = {
                ...object({
                  ...(!isInside && x),
                  ...((!isRoot || isValue) && { tree: reference }),
                }),
                ...(root && { allOf: root }),
                $defs: { node },
              };
              const schema = order === 'reversed' ? reverse(written) : written;

              const end = isList ? [] : null;
              const level = (value, v, inner) => ({
                v,
                ...(isInside && { x: value }),
                h: v + 1,
                ...(inner !== undefined && { next: inner }),
              });
              const bottom = isEndedByGate && !isList ? undefined : end;
              const nest = (inner) => (isList && inner ? [inner] : inner);
              const tree = (value, v) =>
                level(value, v, nest(level(value, v + 2, nest(level(2, v + 4, bottom)))));
              const whole = (value, v) => ({ ...(!isInside && { x: value }), tree: tree(value, v) });
              // Without a value the next level would again have a next level, without an end.
              const isEndless = !isInside && !isList && !isValue;
              const turn = (value) => {
                if (isEndless && value === 1) return { merge: whole(1, 31) };
                return { merge: isInside ? { tree: { x: value } } : { x: value } };
              };
              /** Turn the second level alone, which only a key inside it can. */
              const below = (value) => {
                if (!isInside) return [];
                if (!isList) return [{ merge: { tree: { next: { x: value } } } }];
                if (key === 'declared') return [{ set: [['tree', 'next', 0, 'x'], value] }];
                return [{ set: [['tree', 'next'], [level(value, 8, [level(1, 9, [])])]] }];
              };
              const more = isList
                ? [
                    { insert: [['tree', 'next'], 0, level(1, 11, [level(1, 13, [])])] },
                    { remove: [['tree', 'next'], 1] },
                  ]
                : [];
              const course = [
                ...below(2),
                ...below(1),
                turn(2),
                turn(1),
                ...more,
                { merge: whole(2, 21) },
                turn(1),
              ];
              const inject = write && {
                '#/$defs/node/properties/v': [
                  { when: 1, write: { '../h': 50 } },
                  {
                    when: 21,
                    write: {
                      target: { '../h': 50 },
                      key: { [isInside ? '../x' : '/x']: 1 },
                      undeclared: { [isInside ? '../u' : '/u']: 5 },
                    }[write],
                  },
                ],
              };
              const empty = { ...(!isList && !isEndedByGate && !(isRoot && !isValue) && { tree: null }) };
              const form = {
                schema,
                ...(inject && { inject }),
                ...(start === 'load'
                  ? { initial: whole(1, 1), steps: course }
                  : { initial: empty, steps: [{ merge: whole(1, 1) }, ...course] }),
              };
              add(
                write ? 'rest' : 'table',
                [
                  write ? 'both' : 'recursion',
                  condition,
                  kind,
                  place,
                  key,
                  gated,
                  ...(write ? [write] : []),
                  order,
                  start,
                ].join('/'),
                form,
                condition === 'root' || (condition === 'fragment' && isInside),
              );
            }
}

printHandlers();
printRecursions();
for (const write of ['target', 'key', 'undeclared']) printRecursions(write);
const parts = process.argv[2] ? [process.argv[2]] : ['table', 'rest'];
for (const part of parts)
  for (const form of forms[part]) console.log(JSON.stringify(form));
