import { createDice } from './dice.mjs';

/**
 * Forms whose handlers and formulas read whole values: handlers on objects, lists, rows, tuples, texts, null and booleans, and
 * formulas on the same. A definition stands behind the object `o` and the rows, and conditions change the way that brings it.
 * A handler never writes a container into itself, and none gives the whole value of the form, because both grow without end.
 * @param {number} seed
 */
export function createWholeValueForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 104729 + 59);
  const number = { type: 'number' };
  const text = { type: 'string' };
  const truth = { type: 'boolean' };
  const VALUES = {
    number: [0, 1, 2, 5],
    string: ['', 'a', 'b', '7'],
    boolean: [true, false],
    null: [null],
  };
  const kindsOf = ({ type }) => [type].flat();
  const valueOf = (schema) =>
    pick(VALUES[pick(kindsOf(schema))] ?? [undefined]);
  /** Every declaration that may get a handler, with its pointer; `place` is the object the handler's `./` leads into. */
  const hosts = [];
  const offer = (pointer, schema, names = []) =>
    hosts.push({ pointer, schema, names });

  const CONDITIONS = [
    '/on === 1',
    '/on === 1',
    '/on !== 1',
    '/k === 1',
    "/s === 'a'",
    '/m === null',
    '/f === true',
  ];
  const when = (share, conditions = CONDITIONS) =>
    chance(share) && { controls: { active: pick(conditions) } };
  const withDefault = (schema, share = 0.2) =>
    chance(share)
      ? { ...schema, default: pick(VALUES[kindsOf(schema)[0]]) }
      : schema;
  const scalar = () =>
    pick([
      number,
      number,
      text,
      text,
      truth,
      { type: ['number', 'null'] },
      { type: ['string', 'null'] },
    ]);
  const cut = (share) =>
    chance(share) && { options: { omitEmpty: chance(0.7) } };
  /** A formula on one path. A path that leads into a list or an object there reads a container. */
  const formula = (paths) => pick(paths) + pick(['', '', '', ' + 1', ' * 2']);
  const derived = (paths) => ({
    ...pick([number, text, truth, { type: ['string', 'null'] }]),
    controls: { derived: formula(paths) },
  });

  /** The fields of the definition, which rows and the object `o` share. */
  const record = (pointer) => {
    const properties = {
      a: withDefault(number),
      t: { ...withDefault(text), ...cut(0.2) },
    };
    if (chance(0.5)) properties.n = { type: ['number', 'null'], ...cut(0.3) };
    if (chance(0.4)) properties.b = { ...truth, ...when(0.3) };
    if (chance(0.4)) {
      properties.l = {
        type: 'array',
        items: chance(0.6)
          ? pick([number, { type: ['string', 'null'] }])
          : {
              type: 'object',
              properties: { v: number, w: { ...text, ...when(0.4) } },
            },
        ...(chance(0.4) && { options: { omitTrailingEmpty: true } }),
      };
      offer(`${pointer}/properties/l`, properties.l);
      offer(`${pointer}/properties/l/items`, properties.l.items);
    }
    if (chance(0.35))
      properties.i = {
        type: 'object',
        properties: { c: scalar(), d: { ...number, ...when(0.5) } },
        ...when(0.2),
        ...cut(0.2),
      };
    if (properties.i)
      offer(`${pointer}/properties/i`, properties.i, ['c', 'd']);
    if (chance(0.35))
      properties.x = derived([
        '../t',
        '../t',
        '../n',
        '../b',
        '../l',
        '../i',
        '../a',
        '/s',
        '/m',
      ]);
    if (chance(0.25))
      properties.h = {
        ...number,
        default: 3,
        controls: {
          active: pick([
            "../t === 'a'",
            '../a === 1',
            '../n === null',
            '/on === 1',
          ]),
        },
      };
    for (const name of ['a', 't', 'n', 'b'])
      if (properties[name])
        offer(`${pointer}/properties/${name}`, properties[name]);
    const schema = {
      type: chance(0.2) ? ['object', 'null'] : 'object',
      properties,
    };
    if (chance(0.3)) {
      const extra = {
        controls: { active: pick(["./t === 'a'", './a === 1', '/on === 1']) },
        properties: {
          u: withDefault(number, 0.5),
          ...(chance(0.3) && { t: { default: 'b' } }),
        },
      };
      schema.allOf = [extra];
      offer(`${pointer}/allOf/0/properties/u`, number);
    }
    offer(
      pointer,
      schema,
      Object.keys(properties).filter((name) =>
        ['a', 't', 'n', 'u'].includes(name),
      ),
    );
    return schema;
  };

  const $defs = { D: record('#/$defs/D') };
  if (chance(0.4))
    $defs.E = {
      $ref: '#/$defs/D',
      properties: { a: chance(0.5) ? { default: 4 } : {}, e: number },
    };
  const D = { $ref: '#/$defs/D' };
  const E = $defs.E ? { $ref: '#/$defs/E' } : D;
  const definition = $defs.D;
  const isNullable = kindsOf(definition).includes('null');

  const properties = {
    on: withDefault(number, 0.15),
    k: number,
    s: text,
    m: { type: ['string', 'null'] },
    f: truth,
    out: number,
  };
  for (const name of ['s', 'm', 'f'])
    if (chance(0.4)) offer(`#/properties/${name}`, properties[name]);
  const schema = { type: 'object', properties };
  const fragments = [];

  /** Bring `o` in one way or in several that conditions open and close. */
  const way = pick([
    'direct',
    'direct',
    'inline',
    'turning',
    'turning',
    'added',
    'beside',
  ]);
  const bring = (target, active, more) =>
    fragments.push({
      controls: { active },
      properties: { o: { ...target, ...more } },
    });
  if (way === 'direct') properties.o = { ...D, ...when(0.3) };
  if (way === 'inline') properties.o = record('#/properties/o');
  if (way === 'turning') {
    bring(D, '/on === 1');
    bring(E, '/on !== 1', chance(0.3) && { properties: { z: number } });
  }
  if (way === 'added') {
    properties.o = D;
    bring(E, pick(['/on === 1', '/k === 1']));
  }
  if (way === 'beside') {
    properties.o = { type: definition.type, properties: { a: number } };
    bring(D, '/on === 1');
    if (chance(0.5)) bring(E, '/k === 1');
  }

  const rowKind = pick([
    'none',
    'reference',
    'reference',
    'turning',
    'scalar',
    'tuple',
    'list',
  ]);
  const rowScalar = pick([number, text, { type: ['string', 'null'] }]);
  if (rowKind !== 'none') {
    const item = {
      reference: () => ({ ...D, ...cut(0.2) }),
      turning: () => ({ type: definition.type }),
      scalar: () => rowScalar,
      tuple: () => undefined,
      list: () => ({
        type: 'array',
        items: rowScalar,
        ...(chance(0.4) && { options: { omitTrailingEmpty: true } }),
      }),
    }[rowKind]();
    properties.rows = {
      type: 'array',
      ...(rowKind === 'tuple'
        ? {
            prefixItems: [rowScalar, D],
            ...(chance(0.5) && { items: rowScalar }),
          }
        : { items: item }),
      ...when(0.15),
      ...(chance(0.3) && { options: { omitTrailingEmpty: true } }),
    };
    if (rowKind === 'turning') {
      fragments.push({
        controls: { active: '/k === 1' },
        properties: { rows: { type: 'array', items: D } },
      });
      fragments.push({
        controls: { active: '/k !== 1' },
        properties: { rows: { type: 'array', items: E } },
      });
    }
    offer('#/properties/rows', properties.rows);
    if (rowKind === 'scalar' || rowKind === 'list')
      offer('#/properties/rows/items', item);
    if (rowKind === 'tuple')
      offer('#/properties/rows/prefixItems/0', rowScalar);
  }
  if (fragments.length) schema.allOf = fragments;
  schema.$defs = $defs;

  const reads = [
    '../s',
    '/s',
    '../m',
    '../f',
    '../o/t',
    '/o/n',
    '/o/b',
    '../o',
    '/o/l',
    ...(properties.rows ? ['../rows', '/rows/0', '/rows/1', '/rows/0/t'] : []),
  ];
  for (const name of ['d1', 'd2'])
    if (chance(0.4)) properties[name] = derived(reads);
  if (chance(0.3))
    properties.g = {
      ...number,
      default: 6,
      controls: {
        active: pick([
          "../o/t === 'a'",
          '/o/n === null',
          '(/o).a === 1',
          "typeof /m === 'string'",
          ...(properties.rows
            ? ['(/rows).length > 1', '/rows/0/a === 1', '/rows/1 === null']
            : []),
        ]),
      },
    };

  const inject = {};
  const chosen = many(1, 3, () => pick(hosts)).filter(
    ({ pointer }, index, all) =>
      all.findIndex((other) => other.pointer === pointer) === index,
  );
  for (const { pointer, schema: host, names } of chosen) {
    const isContainer = kindsOf(host).some(
      (kind) => kind === 'object' || kind === 'array',
    );
    const write = () => {
      const entries = [
        ['/out', isContainer ? count(1, 3) : pick([1, 2, { add: 1 }])],
      ];
      if (chance(0.5))
        entries.push([pick(['/see', '/see', '../../see']), { seen: 1 }]);
      if (chance(0.25))
        entries.push([pick(['/s', '/m']), pick(['a', 'b', { clear: 1 }])]);
      if (chance(0.15)) entries.push([pick(['/on', '/k']), pick([0, 1])]);
      if (chance(0.2) && names.length)
        entries.push(['./' + pick(names), pick([1, 'a', 4])]);
      if (chance(0.2))
        entries.push([
          pick(['/o/a', '/o/t', '/rows/0/a', '/rows/0', '/rows/1/t']),
          pick([2, 'b']),
        ]);
      return Object.fromEntries(entries);
    };
    const rows = [];
    if (kindsOf(host).includes('null') && chance(0.5))
      rows.push({ when: null, write: write() });
    if (!isContainer && chance(0.5))
      rows.push({ when: valueOf(host) ?? 1, write: write() });
    rows.push({ write: write() });
    inject[pointer] = rows;
  }

  const entry = (field) =>
    field?.type === 'object'
      ? {
          ...(chance(0.7) && { v: pick([0, 1]) }),
          ...(chance(0.5) && { w: pick(['', 'a']) }),
        }
      : valueOf(field);
  /** A value of the definition, which can hold keys that no declaration in effect names. */
  const object = () => {
    const own = definition.properties;
    return {
      ...(chance(0.7) && { a: pick([0, 1, 1, 2]) }),
      ...(chance(0.6) && { t: pick(['', 'a', 'a', 'b']) }),
      ...(own.n && chance(0.6) && { n: pick([null, null, 1, 3]) }),
      ...(own.b && chance(0.6) && { b: chance(0.5) }),
      ...(own.l && chance(0.7) && { l: many(0, 3, () => entry(own.l.items)) }),
      ...(own.i &&
        chance(0.6) && {
          i: {
            ...(chance(0.6) && { c: valueOf(own.i.properties.c) }),
            ...(chance(0.5) && { d: pick([1, 2]) }),
          },
        }),
      ...(chance(0.25) && { [pick(['u', 'e', 'extra'])]: pick([1, 8]) }),
    };
  };
  const whole = () => (isNullable && chance(0.25) ? null : object());
  const row = (index = 0) => {
    if (rowKind === 'scalar' || (rowKind === 'tuple' && index !== 1))
      return valueOf(rowScalar);
    return rowKind === 'list' ? many(0, 3, () => valueOf(rowScalar)) : whole();
  };
  const rowValues = () =>
    Array.from({ length: count(0, 3) }, (_, index) => row(index));
  const root = (share) => ({
    ...(chance(share) && { on: pick([0, 1, 1]) }),
    ...(chance(share) && { k: pick([0, 1]) }),
    ...(chance(share) && { s: pick(['', 'a', 'b']) }),
    ...(chance(share) && { m: pick([null, 'a', '3']) }),
    ...(chance(share) && { f: chance(0.5) }),
    ...(chance(share + 0.2) && { o: whole() }),
    ...(properties.rows && chance(share + 0.2) && { rows: rowValues() }),
  });

  const own = definition.properties;
  const change = (at) =>
    pick([
      () => ({ set: [[...at, 'a'], pick([0, 1, 2])] }),
      () => ({ set: [[...at, 't'], pick(['', 'a', 'b'])] }),
      () => ({ delete: [[...at, pick(['a', 't'])]] }),
      ...(own.n ? [() => ({ set: [[...at, 'n'], pick([null, 1])] })] : []),
      ...(own.b ? [() => ({ set: [[...at, 'b'], chance(0.5)] })] : []),
      ...(own.i ? [() => ({ set: [[...at, 'i', 'd'], pick([1, 2])] })] : []),
      ...(own.l
        ? [
            () => ({ push: [[...at, 'l'], entry(own.l.items)] }),
            () => ({ remove: [[...at, 'l'], 0] }),
            () => ({
              set: [[...at, 'l'], many(0, 2, () => entry(own.l.items))],
            }),
          ]
        : []),
    ])();
  const move = () => {
    const index = pick([0, 0, 1]);
    return pick([
      () => ({ insert: ['rows', index, row(index)] }),
      () => ({ insert: ['rows', 0, row(0)] }),
      () => ({ remove: ['rows', index] }),
      () => ({ remove: ['rows', 0] }),
      () => ({ push: ['rows', row(1)] }),
      () => ({ push: ['rows'] }),
      () => ({ pop: ['rows'] }),
      () => ({ set: ['rows', rowValues()] }),
      () =>
        rowKind === 'scalar'
          ? { set: [['rows', index], valueOf(rowScalar)] }
          : rowKind === 'list'
            ? { push: [['rows', index], valueOf(rowScalar)] }
            : change(['rows', rowKind === 'tuple' ? 1 : index]),
      () =>
        rowKind === 'scalar'
          ? { set: [['rows', index], valueOf(rowScalar)] }
          : rowKind === 'list'
            ? { remove: [['rows', index], 0] }
            : change(['rows', rowKind === 'tuple' ? 1 : index]),
    ])();
  };
  const step = () =>
    pick([
      () => ({ set: ['on', pick([0, 1])] }),
      () => ({ set: ['on', pick([0, 1])] }),
      () => ({ set: ['k', pick([0, 1])] }),
      () => ({
        set: pick([
          ['s', pick(['', 'a', 'b'])],
          ['m', pick([null, 'a'])],
          ['f', chance(0.5)],
        ]),
      }),
      () => ({ set: ['out', 9] }),
      () => ({ [pick(['merge', 'merge', 'overwrite'])]: root(0.3) }),
      () => ({ merge: { o: whole() } }),
      () => ({ delete: ['o'] }),
      () => change(['o']),
      () => change(['o']),
      ...(properties.rows ? [move, move, move, move] : []),
    ])();
  return { schema, inject, initial: root(0.5), steps: many(3, 7, step) };
}
