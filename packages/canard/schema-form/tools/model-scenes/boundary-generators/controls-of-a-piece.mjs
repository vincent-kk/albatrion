/**
 * Print the forms of one origin of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/controls-of-a-piece.mjs <piece-inject | piece-tags | piece-fields>`. Nothing is drawn.
 *
 * A control on a piece belongs to the field that holds the piece. The forms state `inject`, `discriminator` or `fields` there, and
 * the names list what they vary:
 *
 * host         the field that holds the pieces: a number, an object, a row of numbers or of objects, or the root
 * arrangement  one piece that always applies or has a condition, two that turn, one beside the same control on the field, one in
 *              an alternative that nothing chooses, with a condition and without
 * spelling     the piece written out, or by a reference
 *
 * `piece-fields` also varies who declares the child and which control the entry gives it.
 */
const NUMBER = { type: 'number' };
const D = '#/$defs/';
const [origin] = process.argv.slice(2);
const active = (on) => ({ active: `/on === ${on}` });

/** Where the field stands. Each gives the form around it, the value around its own, and the pointer to it. */
const HOSTS = {
  leaf: (field) => [{ properties: { p: field } }, (v) => ({ p: v }), '#/properties/p'],
  object: (field) => [{ properties: { p: field } }, (own) => ({ p: own }), '#/properties/p'],
  row: (field) => [
    { properties: { r: { type: 'array', items: field } } },
    (own) => ({ r: [own, own] }),
    '#/properties/r/items',
  ],
  root: (field) => [field, (own) => own, '#'],
};

/**
 * Arrange pieces around a field.
 * @param own - What the field states itself.
 * @param first - The piece under test.
 * @param second - Another piece with the same control.
 * @returns The field by arrangement. A piece is `[content, more controls]`, so that it can be written by a reference.
 */
const arrange = (own, first, second) => ({
  always: { ...own, allOf: [[first]] },
  condition: { ...own, allOf: [[first, active(1)]] },
  turn: { ...own, allOf: [[first, active(1)], [second, active(2)]] },
  beside: { ...second, ...own, allOf: [[first, active(1)]] },
  alternative: { ...own, oneOf: [[first], [{}]] },
  'closed alternative': { ...own, oneOf: [[first, active(1)], [{}]] },
});

/** Write the pieces of a field out or by references, and note where each content stands. */
function spell(field, isReference, pointer) {
  const $defs = {};
  const places = new Map([[field, pointer]]);
  const write = ([content, more], keyword, index) => {
    const controls = more && { ...(!isReference && content.controls), ...more };
    if (!isReference) {
      places.set(content, `${pointer}/${keyword}/${index}`);
      return { ...content, ...(controls && { controls }) };
    }
    const name = `D${index}`;
    $defs[name] = content;
    places.set(content, D + name);
    return { $ref: D + name, ...(controls && { controls }) };
  };
  const written = { ...field };
  for (const keyword of ['allOf', 'oneOf'])
    if (field[keyword]?.some(Array.isArray))
      written[keyword] = field[keyword].map((piece, index) => write(piece, keyword, index));
  return { written, $defs, places };
}

/** Print a form played with every condition in turn, back to the first one. */
function print(name, at, field, isReference, values, readHandlers = () => ({})) {
  const { written, $defs, places } = spell(field, isReference, HOSTS[at]({})[2]);
  const [form, around] = HOSTS[at](written);
  const schema = {
    type: 'object',
    ...form,
    properties: { on: NUMBER, v: NUMBER, out: NUMBER, ...form.properties },
    ...(isReference && { $defs }),
  };
  const [initial, ...inputs] = values.map((own, index) => ({ on: index % 3, v: index + 1, ...around(own) }));
  const inject = readHandlers(places);
  console.log(
    JSON.stringify({
      name: `${origin}/${at}/${name}/${isReference ? 'reference' : 'inline'}`,
      schema,
      initial,
      steps: inputs.map((overwrite) => ({ overwrite })),
      ...(Object.keys(inject).length && { inject }),
    }),
  );
}
const spellings = [false, true];

if (origin === 'piece-inject')
  for (const at of Object.keys(HOSTS)) {
    const isNumber = at === 'leaf' || at === 'row';
    const own = isNumber ? NUMBER : { type: 'object', properties: { m: NUMBER } };
    // The model runs no handler for a change below its object. So the value of an object stays, and the root, whose value has the
    // condition in it, has only the forms in which every change of the condition changes the handler.
    const values = [1, 2, 3, 4].map((m) => (isNumber ? m : { m: 1 }));
    const [first, second] = [{ title: 'first' }, { title: 'second' }];
    const { always, beside, ...conditional } = arrange(own, first, second);
    for (const [how, field] of Object.entries(at === 'root' ? conditional : { always, beside, ...conditional }))
      for (const isReference of spellings)
        print(how, at, field, isReference, values, (places) => {
          const write = (value) => [{ write: { '/out': isNumber ? { add: value } : value } }];
          const inject = { [places.get(first)]: write(10) };
          if (places.has(second)) inject[places.get(second)] = write(20);
          if (how === 'beside') inject[places.get(field)] = write(20);
          return inject;
        });
  }

if (origin === 'piece-tags') {
  const branch = (value, name) => ({
    properties: { kind: { ...NUMBER, const: value }, [name]: { ...NUMBER, default: value + 2 } },
  });
  // The model knows one tag for a field, so every piece names the same one.
  const tagged = (one, other) => ({
    controls: { discriminator: 'kind' },
    oneOf: [branch(1, one), branch(2, other)],
  });
  for (const at of ['object', 'row', 'root']) {
    const own = { type: 'object', properties: { m: NUMBER } };
    const values = [{ kind: 1 }, { kind: 2 }, { kind: 1 }, { kind: 3 }];
    const { beside, ...others } = arrange(own, tagged('x', 'y'), tagged('y', 'z'));
    const forms = { ...others, beside: { ...beside, properties: own.properties } };
    for (const [how, field] of Object.entries(forms))
      for (const isReference of spellings) print(how, at, field, isReference, values);
  }
}

if (origin === 'piece-fields') {
  const ENTRIES = {
    default: [{ default: 5 }, { default: 6 }],
    derived: [{ derived: '/v + 10' }, { derived: '/v + 20' }],
    active: [{ active: '/v !== 2' }, { active: '/v !== 3' }],
  };
  const m = { properties: { m: NUMBER } };
  // The model answers an entry only beside a declaration of its child.
  const DECLARED = { 'the piece': [{}, m], both: [m, m] };
  for (const at of ['object', 'row', 'root'])
    for (const [what, entries] of Object.entries(ENTRIES))
      for (const [who, [own, more]] of Object.entries(DECLARED)) {
        const [first, second] = entries.map((controls) => ({
          controls: { fields: [{ targets: ['m'], controls }] },
          ...more,
        }));
        for (const [how, field] of Object.entries(arrange({ type: 'object', ...own }, first, second)))
          for (const isReference of spellings)
            print(`${what}/${who}/${how}`, at, field, isReference, [{}, {}, {}, {}]);
      }
}
