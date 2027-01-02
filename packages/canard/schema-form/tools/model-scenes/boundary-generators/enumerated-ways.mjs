/**
 * Print the forms of `enumerated-ways` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/enumerated-ways.mjs`. Nothing is drawn.
 *
 * One field gets the definition `D` by several ways, with no property between. The names list what varies:
 *
 * address  a leaf, an object with a field below, the root, a row, or a field that another piece of its parent gives a text (`mixed`)
 * levels   one definition `W1` around `D`, or `W2` around `W1` as well
 * pieces   the two pieces of each, outermost first: `A` always applies, `C` has a condition, `U` is an alternative that nothing
 *          chooses, `T` one that a tag chooses
 * setting  what the ways state beside the reference: nothing, the first piece, the second one, or all
 * kind     a default, seen at the load; a formula, seen after every input; handlers that write one address
 * start    the conditions at the load: all on or all off. The inputs turn them one after the other
 *
 * `types` brings one definition by open alternatives, by a chosen one and by a plain piece, and varies its types.
 */
const NUMBER = { type: 'number' };
const D = '#/$defs/';
const PAIRS = ['AA', 'AC', 'CA', 'CC', 'UU', 'UC', 'CU'];
const print = (name, form) => console.log(JSON.stringify({ name: `enumerated-ways/${name}`, ...form }));

/** State a value for `m`, or for the leaf itself. */
const state = (kind, value, path) => ({
  ...NUMBER,
  ...(kind === 'derived' ? { controls: { derived: `${path} + ${value}` } } : { default: value }),
});

function build({ address, outer, inner, setting, kind, isOn }) {
  const isLeaf = address === 'leaf';
  const isInside = address === 'root' || address === 'row';
  const isBelow = address === 'object' || address === 'mixed';
  const read = (value) => state(kind, value, isBelow ? '../../v' : '../v');

  /** What a way states beside its reference. */
  const beside = (value) => {
    if (value === undefined) return {};
    if (!isLeaf) return { properties: { m: read(value) } };
    const { type: _, ...stated } = read(value);
    return stated;
  };
  /** A definition with two pieces that each refer to `target`. */
  const wrap = (target, pair, level, names) => {
    const values = [0, 1].map((index) =>
      setting === 'all' || setting === ['first', 'second'][index] ? level * 10 + index + 1 : undefined,
    );
    const pieces = [...pair].map((mode, index) => {
      const piece = { $ref: target, ...beside(values[index]) };
      const { controls, properties } = piece;
      const active = mode === 'C' && { active: `${isInside ? './' : '../'}${names[index]} === 1` };
      const tag = mode === 'T' && { kind: { ...NUMBER, const: index + 1 } };
      if (controls || active) piece.controls = { ...controls, ...active };
      if (tag || properties) piece.properties = { ...tag, ...properties };
      if (kind === 'handler' && values[index] !== undefined)
        piece.properties = { ...piece.properties, [`h${level}${index}`]: { ...NUMBER, default: 1 } };
      return piece;
    });
    return {
      ...(!isLeaf && { type: 'object' }),
      ...(pair === 'TT' && { controls: { discriminator: 'kind' }, properties: { kind: NUMBER } }),
      [/[UT]/.test(pair) ? 'oneOf' : 'allOf']: pieces,
    };
  };

  const base = isLeaf
    ? read(1)
    : { type: 'object', properties: { m: read(1), ...(kind === 'handler' && { s: { ...NUMBER } }) } };
  const $defs = { D: base, W1: wrap(`${D}D`, inner, 1, ['a', 'b']) };
  if (outer) $defs.W2 = wrap(`${D}W1`, outer, 2, ['c', 'd']);
  if (address === 'mixed') for (const name of ['W1', 'W2']) delete $defs[name]?.type;

  const top = { $ref: outer ? `${D}W2` : `${D}W1` };
  const names = ['a', 'b', ...(outer ? ['c', 'd'] : [])];
  const flags = Object.fromEntries(names.map((name) => [name, isOn ? 1 : 0]));
  const fields = { v: NUMBER, ...Object.fromEntries(names.map((name) => [name, NUMBER])) };
  const isTagged = (outer ?? inner) === 'TT';
  const inside = isLeaf ? undefined : isTagged ? { kind: 1 } : {};
  const values = { v: 100, ...flags };
  const [schema, initial] = {
    leaf: () => [{ type: 'object', properties: { ...fields, p: { ...NUMBER, ...top } } }, values],
    object: () => [{ type: 'object', properties: { ...fields, p: top } }, { ...values, p: inside }],
    root: () => [{ ...top, properties: fields, type: 'object' }, { ...values, ...inside }],
    row: () => [
      { type: 'object', properties: { r: { type: 'array', items: { ...top, properties: fields } } } },
      { r: [{ ...values, ...inside }] },
    ],
    mixed: () => [
      {
        type: 'object',
        properties: { ...fields, e: NUMBER },
        allOf: [
          { controls: { active: './e === 0' }, properties: { p: top } },
          { controls: { active: './e === 1' }, properties: { p: { type: 'string' } } },
        ],
      },
      { ...values, e: 0, p: inside },
    ],
  }[address]();

  const set = (path, value) => ({ set: [[...(address === 'row' ? ['r', 0] : []), ...path], value] });
  const steps = names.map((name) => set([name], isOn ? 0 : 1));
  steps.push(set([names[0]], isOn ? 1 : 0));
  if (isTagged) steps.splice(1, 0, set([...(isBelow ? ['p'] : []), 'kind'], 2));
  if (address === 'mixed') steps.push(set(['e'], 1), set(['e'], 0));
  return { schema: { ...schema, $defs }, initial, steps };
}

const starts = [
  [false, 'off'],
  [true, 'on'],
];
for (const address of ['leaf', 'object', 'root', 'row', 'mixed']) {
  const hasTags = address !== 'leaf' && address !== 'mixed';
  for (const kind of ['default', 'derived'])
    for (const [isOn, start] of starts) {
      for (const inner of hasTags ? [...PAIRS, 'TT'] : PAIRS)
        for (const setting of ['none', 'first', 'second', 'all'])
          print(`${address}/1/${inner}/${setting}/${kind}/${start}`, build({ address, inner, setting, kind, isOn }));
      // With two levels a default is played from closed ways only.
      if (kind === 'default' && isOn) continue;
      for (const outer of ['AA', 'AC', 'CC', 'UC', ...(hasTags ? ['TT'] : [])])
        for (const inner of ['AA', 'CA', 'CC', 'UU', 'CU'])
          for (const setting of address === 'row' || address === 'mixed' ? ['all'] : ['second', 'all'])
            print(
              `${address}/2/${outer}-${inner}/${setting}/${kind}/${start}`,
              build({ address, outer, inner, setting, kind, isOn }),
            );
    }
}

/** A field of `D` and one beside each reference have a handler, and all are given a value at once. */
function addHandlers(form, address) {
  const { $defs, properties } = form.schema;
  const inject = { [`${D}D/properties/s`]: [{ write: { '/out': 1 } }] };
  const given = { s: 1 };
  for (const [name, level] of [['W1', 1], ['W2', 2]])
    for (const keyword of ['allOf', 'oneOf'])
      $defs[name]?.[keyword]?.forEach((piece, index) => {
        delete piece.properties?.m;
        for (const field of Object.keys(piece.properties ?? {}).filter((key) => key.startsWith('h'))) {
          delete piece.properties[field].default;
          given[field] = 1;
          inject[`${D}${name}/${keyword}/${index}/properties/${field}`] = [{ write: { '/out': level * 10 + index + 1 } }];
        }
      });
  delete $defs.D.properties.m;
  properties.out = NUMBER;
  const { initial } = form;
  Object.assign({ object: initial.p, row: initial.r?.[0], root: initial }[address], given);
  return { ...form, inject, initial: { ...initial, out: 0 } };
}
const HANDLED = [
  ...[...PAIRS, 'TT'].map((inner) => [undefined, inner]),
  ['AA', 'AA'],
  ['AC', 'CA'],
  ['CC', 'CC'],
  ['UC', 'CU'],
  ['TT', 'CC'],
];
for (const address of ['object', 'root', 'row'])
  for (const [isOn, start] of starts)
    for (const [outer, inner] of HANDLED)
      for (const setting of outer ? ['all'] : ['first', 'second', 'all'])
        print(
          `${address}/${outer ? `2/${outer}-` : '1/'}${inner}/${setting}/handler/${start}`,
          addHandlers(build({ address, outer, inner, setting, kind: 'handler', isOn }), address),
        );

const NULL = { type: 'null' };
const when = (name, schema) => ({ ...schema, controls: { active: `../${name} === 1` } });
const TYPES = {
  ns: { type: ['number', 'string'] },
  'ns+c': { type: ['number', 'string'], allOf: [when('a', NUMBER)] },
  'n|s': { anyOf: [NUMBER, { type: 'string' }] },
};
const HOLDERS = {
  'two open': (d) => ({ anyOf: [d, { ...d, title: 'x' }] }),
  'open beside null': (d) => ({ oneOf: [d, NULL] }),
  'open and always': (d) => ({ anyOf: [d, NULL], allOf: [d] }),
  'open and chosen': (d) => ({ anyOf: [d, when('b', d)] }),
  'in two keywords': (d) => ({ anyOf: [d, NULL], oneOf: [d, { type: 'string' }] }),
  'chosen twice': (d) => ({ allOf: [when('a', d), when('b', d)] }),
  'below another': (d) => ({ anyOf: [{ allOf: [d] }, { anyOf: [d, NULL] }] }),
};
for (const [type, definition] of Object.entries(TYPES))
  for (const [holder, hold] of Object.entries(HOLDERS))
    for (const value of [5, 't', null])
      for (const setting of ['none', 'default'])
        print(`types/${type}/${holder}/${setting}/value/${value}`, {
          schema: {
            type: 'object',
            properties: {
              a: NUMBER,
              b: NUMBER,
              p: { type: ['number', 'string', 'null'], ...hold({ $ref: `${D}D` }) },
            },
            $defs: { D: { ...definition, ...(setting === 'default' && { default: 7 }) } },
          },
          initial: { a: 0, b: 0, ...((value !== null || setting === 'none') && { p: value }) },
          steps: [
            { set: [['a'], 1] },
            { set: [['b'], 1] },
            { set: [['p'], value === 't' ? 6 : 'u'] },
            { set: [['a'], 0] },
          ],
        });
