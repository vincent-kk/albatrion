// Scenarios for tools/benchmarks/call-counts/growth.mts. n counts fields, rows or conditions.
// `touches: 'constant'` changes a fixed number of fields whatever n is, so no function may do work that grows with n.
// `touches: 'n'` loads or moves n of them, so work may grow as fast as sorting them (n log n) but not faster.
import assert from 'node:assert/strict';

export interface GrowthScenario {
  touches: 'constant' | 'n';
  schema(n: number): unknown;
  value(n: number): unknown;
  /** Set where no input changes the form, so the work must be that of an input with nothing to do. */
  isUnchanged?: true;
  /** Return one input; call i alternates two states so repeated inputs keep changing the form. Absent for a load. */
  input?(root: any, n: number, merge: number, setContext: (root: any, context: object) => void): (i: number) => void;
}

const num = { type: 'number' };
const row = { type: 'object', properties: { a: num, b: num, c: num } };
const active = (condition: string) => ({ controls: { active: condition } });
const keyed = (n: number, value: (i: number) => unknown, name = 'f') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i}`, value(i)]));
const flat = (n: number, more: object = {}) => ({ type: 'object', properties: { ...keyed(n, () => num), ...more } });
const list = (items: object, more: object = {}) => ({ type: 'object', properties: { on: num, rows: { type: 'array', items }, ...more } });
const rows = (n: number, value: (i: number) => unknown) => ({ on: 1, rows: Array.from({ length: n }, (_, i) => value(i)) });
const fragmentRow = { type: 'object', properties: { k: num, a: num }, allOf: [{ ...active('./k === 1'), properties: { v: num, w: num } }] };
const branch = (kind: string, key: string) => ({ properties: { kind: { type: 'string', const: kind }, [key]: num } });
const taggedRow = { type: 'object', properties: { a: num }, controls: { discriminator: 'kind' }, oneOf: [branch('x', 'p'), branch('y', 'q')] };
const formulaRow = { type: 'object', properties: { a: num, d: { ...num, controls: { derived: '../a + 1' } } } };
const inject = { controls: { inject: (value: number) => ({ '../t': value + 1 }) } };
/** A source `s` whose handler writes into an object with one field or into a list. */
const injecting = (returned: (value: number) => object) => ({ type: 'object', properties: { s: { ...num, controls: { inject: returned } }, o: { type: 'object', properties: { a: num } }, rows: { type: 'array', items: { type: 'object', properties: { a: num } } } } });
/** An object whose n fields stay hidden beside one that shows. */
const hiding = (n: number) => ({ type: 'object', properties: { on: num, p: { type: 'object', properties: { c: num, ...keyed(n, () => ({ ...num, ...active('/on === 1') })) } } } });
/** An object of n formulas beside a field ten objects down that one formula reads. */
const deep = (n: number) => {
  let branch: object = { type: 'object', properties: { changed: num, dependent: { ...num, controls: { derived: '../changed + 1' } } } };
  for (let depth = 0; depth < 10; depth++) branch = { type: 'object', properties: { next: branch } };
  return { type: 'object', properties: { branch, source: num, ...keyed(n, () => ({ ...num, controls: { derived: '../source + 1' } })) } };
};
const deepValue = (n: number) => {
  let branch: object = { changed: 0, dependent: 1 };
  for (let depth = 0; depth < 10; depth++) branch = { next: branch };
  return { branch, source: 0, ...keyed(n, () => 1) };
};
/** A row that lists rows of its own kind, and n of them split in halves. */
const recursiveRow = { type: 'object', properties: { amount: num, total: { ...num, controls: { derived: '../amount + 1' } }, children: { type: 'array', items: { $ref: '#/$defs/branch' } } } };
const recursiveRows = (n: number): object => ({ amount: 1, children: [n >> 1, n - 1 - (n >> 1)].filter(Boolean).map(recursiveRows) });
/** A definition that recurs through a property and a list, which n / 16 pieces bring. The first piece applies. */
const pieces = (n: number) => n >> 4;
const recurring = { $ref: '#/$defs/piece' };
const recurringPieces = (n: number) => ({
  type: 'object',
  properties: { ...keyed(pieces(n), () => num, 'c'), top: recurring },
  $defs: { piece: { type: ['object', 'null'], properties: { v: num }, allOf: Array.from({ length: pieces(n) }, (_, i) => ({ ...active(`/c${i} === 1`), properties: { next: recurring, rows: { type: 'array', items: recurring } } })) } },
});
/** An object whose open branch has n pieces, each under two conditions of its own, behind which it turns to null, and with a name. */
const branchWithChoices = (n: number) => ({
  type: 'object',
  properties: {
    ...keyed(2 * n, () => num),
    p: {
      type: ['object', 'null'],
      anyOf: [
        { type: 'object', properties: { x: num } },
        { properties: { z: num }, allOf: Array.from({ length: n }, (_, i) => ({ ...active(`/f${2 * i} === 1`), properties: { [`y${i}`]: num }, allOf: [{ ...active(`/f${2 * i + 1} === 1`), type: 'null' }] })) },
      ],
    },
  },
});
const formula = (derived: string) => ({ ...num, controls: { derived } });
/** Formulas d1 to dn over the source d0; the i-th reads the fields before it. */
const formulas = (n: number, derived: (i: number) => string) => ({ type: 'object', properties: { d0: num, ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`d${i + 1}`, formula(derived(i + 1))])) } });
/** Formulas that each read an undeclared name of their own. */
const keyReaders = (n: number) => ({ type: 'object', properties: keyed(n, (i) => formula(`../m${i} + 1`), 'd') });
/** An object with a chain of formulas, each showing a field by a condition, which one formula reads whole. */
const mixedChain = (length: number) => ({
  o: { type: 'object', properties: { ...formulas(length, (i) => `../d${i - 1} + 1`).properties, ...keyed(length, (i) => ({ ...num, ...active(`../d${i} % 2 === 0`) }), 'g') } },
  whole: formula('Object.keys(../o || {}).length'),
});
const passOn = (i: number) => ({ ...num, controls: { inject: (value: number) => ({ [`../s${i + 1}`]: value + 1 }) } });
const sixteen = Array.from({ length: 16 }, (_, i) => i);
const watchers = (value: unknown) => Object.fromEntries(sixteen.map((i) => [`w${i}`, value]));
const middle = (n: number) => n >> 1;
const write = (path: (n: number) => string, value: (i: number) => unknown) => (root: any, n: number) => {
  const node = root.find(path(n));
  return (i: number) => node.setValue(value(i));
};

/** `o.d` is a number while `o.on` is 2 and `arriving` while it is 1; the input turns it back and forth. */
const replacing = (arriving: object) => ({ o: { type: 'object', properties: { on: num }, allOf: [{ ...active('/o/on === 1'), properties: { d: arriving } }, { ...active('/o/on === 2'), properties: { d: num } }] } });
const gatedRow = { type: 'object', properties: { p: num }, allOf: [{ ...active('/o/on === 1'), properties: { v: num } }] };
const replace = (d: unknown) => (root: any, _: number, merge: number) => { const node = root.find('/o'); return (i: number) => node.setValue(i % 2 ? { on: 2, d: 3 } : { on: 1, d }, merge); };
const numbered = { o: { on: 2, d: 3 } };
const gatedRows = (n: number) => Array.from({ length: n }, (_, i) => ({ p: i, v: i }));

/** A number at a place that a list or a text takes in other phases; the place holds a list no expression reads. */
const taking = { type: 'object', properties: { phase: num }, allOf: [{ ...active('/phase === 1'), properties: { place: num } }, { ...active('/phase === 2'), properties: { place: { type: 'array', items: num } } }, { ...active('/phase === 3'), properties: { place: { type: 'string' } } }] };
const counted = (n: number) => Array.from({ length: n }, (_, i) => i);
/** A text whose output is the same without a value and with an empty one. */
const quietText = { type: 'string', options: { omitEmpty: true } };
const writeQuietly = (address: string): GrowthScenario['input'] => (root) => { const node = root.find(address); return (i) => node.setValue(i % 2 ? undefined : ''); };

const mergeOne = (key: string) => (root: any, _: number, merge: number) => (i: number) => root.setValue({ [key]: 1e6 + i }, merge);

/** n fields with a control that reads the length of one list: every other one from the object around the list. */
const readingRowsInTwoWays = (control: 'visible' | 'active'): GrowthScenario => ({
  touches: 'n',
  schema: (n) => ({ type: 'object', properties: { box: { type: 'object', properties: { rows: { type: 'array', items: row } } }, ...keyed(n, (i) => ({ ...num, controls: { [control]: i % 2 ? '(/box).rows.length > 1' : '(/box/rows).length > 1' } })) } }),
  value: (n) => ({ box: { rows: Array.from({ length: n }, (_, i) => ({ a: i, b: i })) } }),
  input: write((n) => `/box/rows/${middle(n)}/b`, (i) => 1e6 + i),
});

/** Rows that each hold a list, and a formula that reads the list of the first row. The input writes into the second row. */
const outerLists = (options: object) => ({ type: 'array', items: { type: 'object', properties: { inner: { type: 'array', items: { type: 'object', properties: { v: num } }, options } } } });
const readingOneInnerList = (prepare: (root: any) => any, derived = '(/outer/0/inner).length + 1', options: object = {}): GrowthScenario => ({
  touches: 'constant',
  schema: () => ({ type: 'object', properties: { outer: outerLists(options), d: formula(derived) } }),
  value: (n) => ({ outer: Array.from({ length: 2 }, () => ({ inner: counted(n).map((v) => ({ v })) })) }),
  input: (root) => { const node = prepare(root).find('/outer/1/inner/0/v'); return (i) => node.setValue(1e6 + i); },
});

/** Insert a row before all others, and remove it. */
const moveRows = (root: any) => { const node = root.find('/rows'); return (i: number) => (i % 2 ? node.remove(0) : node.insert(0, { a: i })); };
/** A field that reads the first row of `rows`, by its position. */
const placeReader = { first: formula('/rows/0/a + 1') };

/** Move the first child of a recursive row. Only its siblings read the new first amount. */
const movingChildren = (touches: GrowthScenario['touches']): GrowthScenario => ({
  touches,
  schema: () => ({
    ...list({ $ref: '#/$defs/branch' }, { first: formula('/rows/0/children/0/amount + 1') }),
    $defs: { branch: { ...recursiveRow, properties: { ...recursiveRow.properties, first: formula('../../0/amount + 1') } } },
  }),
  value: (n) => ({
    rows: [
      { amount: 1, children: counted(touches === 'n' ? n : 2).map((amount) => ({ amount })) },
      recursiveRows(n),
    ],
  }),
  input: (root) => {
    const children = root.find('/rows/0/children');
    return (i) => (i % 2 ? children.remove(0) : children.insert(0, { amount: i }));
  },
});

/** An object with n declared names that have no value, one that has, and n names of its own. */
const absentNames = (n: number, beside: object = {}) => ({ type: 'object', properties: { box: flat(n, { x: num }), ...beside } });
const extras = (n: number) => ({ box: { x: 1, ...keyed(n, (i) => i, 'e') } });

export const growthScenarios: Record<string, GrowthScenario> = {
  'field-in-flat-form': { touches: 'constant', schema: flat, value: (n) => keyed(n, (i) => i), input: write((n) => `/f${middle(n)}`, (i) => 1e6 + i) },
  'merge-one-key': { touches: 'constant', schema: flat, value: (n) => keyed(n, (i) => i), input: (root, _, merge) => (i) => root.setValue({ f0: 1e6 + i }, merge) },
  'reference-condition-chain': {
    touches: 'n',
    schema: (n) => ({
      type: 'object',
      properties: { g: num, e: { $ref: `#/$defs/T${n - 1}` } },
      $defs: keyed(n, (i) => ({
        ...(i ? { $ref: `#/$defs/T${i - 1}` } : num),
        ...active(`/g !== ${i}`),
      }), 'T'),
    }),
    value: () => ({ g: -1, e: 4 }),
    input: write(() => '/g', (i) => -2 - i),
  },
  'condition-on-a-shared-property-reference': {
    touches: 'constant',
    schema: (n) => ({
      ...flat(n, {
        a: num,
        h: num,
        left: { $ref: '#/$defs/T', ...active('../h === 1') },
        right: { $ref: '#/$defs/T' },
      }),
      $defs: { T: { ...num, ...active('../a === 1') } },
    }),
    value: (n) => ({ ...keyed(n, (i) => i), a: 1, h: 1, left: 2, right: 3 }),
    input: write(() => '/h', (i) => i % 2),
  },
  'condition-on-a-shared-row-reference': {
    touches: 'constant',
    schema: () => ({
      ...list({
        type: 'object',
        properties: {
          a: num,
          h: num,
          left: { $ref: '#/$defs/T', ...active('../h === 1') },
          right: { $ref: '#/$defs/T' },
        },
      }),
      $defs: { T: { ...num, ...active('../a === 1') } },
    }),
    value: (n) => rows(n, () => ({ a: 1, h: 1, left: 2, right: 3 })),
    input: write(() => '/rows/0/h', (i) => i % 2),
  },
  'formula-in-unconditional-pieces': {
    touches: 'constant',
    schema: (n) => ({
      ...flat(n),
      allOf: [1, 2].map((add) => ({
        properties: keyed(n, (i) => formula(`../f${i} + ${add}`), 'd'),
      })),
    }),
    value: (n) => keyed(n, (i) => i),
    input: write(() => '/f0', (i) => 1e6 + i),
  },
  'formula-beside-fields': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { derived: '../f0 + 1' } } }), value: (n) => keyed(n, (i) => i), input: write(() => '/f0', (i) => 1e6 + i) },
  'injection-beside-fields': { touches: 'constant', schema: (n) => flat(n, { s: { ...num, ...inject }, t: num }), value: (n) => ({ ...keyed(n, (i) => i), s: 1, t: 1 }), input: write(() => '/s', (i) => 1e6 + i) },
  'gate-beside-fields': { touches: 'constant', schema: (n) => flat(n, { on: num, g0: { ...num, ...active('../on === 1') }, g1: { ...num, ...active('../on === 1') } }), value: (n) => ({ ...keyed(n, (i) => i), on: 1, g0: 1, g1: 1 }), input: write(() => '/on', (i) => i % 2) },
  'injected-key-beside-keys': { touches: 'constant', schema: () => injecting((value) => ({ '/o/t': value })), value: (n) => ({ s: 0, o: { a: 1, ...keyed(n, (i) => i, 'k') } }), input: write(() => '/s', (i) => 1e6 + i) },
  'injected-name-in-a-wide-key': { touches: 'constant', schema: () => injecting((value) => ({ '/o/t/u': value })), value: (n) => ({ s: 0, o: { a: 1, t: keyed(n, (i) => i, 'k') } }), input: write(() => '/s', (i) => 1e6 + i) },
  'injected-keys-into-one-object': { touches: 'n', schema: (n) => injecting((value) => keyed(n, () => value, '/o/t')), value: (n) => ({ s: 0, o: { a: 1, ...keyed(n, (i) => i, 'k') } }), input: write(() => '/s', (i) => 1e6 + i) },
  'injected-list-and-its-rows': { touches: 'n', schema: (n) => injecting((value) => ({ '/rows': Array.from({ length: n }, () => ({ a: 0 })), ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`/rows/${i}/a`, value])) })), value: () => ({ s: 0, rows: [] }), input: write(() => '/s', (i) => 1e6 + i) },
  'injected-name-into-missing-wide-objects': { touches: 'constant', schema: (n) => ({ type: 'object', properties: { s: { ...num, controls: { inject: (value: number) => ({ [`/o${value}/in/f0`]: 1 }) } }, ...keyed(9, () => flat(n, { in: flat(n) }), 'o') } }), value: () => ({ s: 8 }), input: write(() => '/s', (i) => i) },
  'injected-name-at-the-end-of-a-long-path': { touches: 'n', schema: (n) => injecting((value) => ({ ['/o' + '/t'.repeat(n)]: value })), value: () => ({ s: 0, o: {} }), input: write(() => '/s', (i) => 1e6 + i) },
  'injected-numbers-and-then-an-object-at-one-key': { touches: 'n', schema: (n) => injecting((value) => [...counted(n).map((each) => ['/o/t/a', each]), ['/o/t/a', keyed(n, (i) => i)], ['/o/b', value]]), value: (n) => ({ s: 0, o: { t: { a: keyed(n, (i) => i) } } }), input: write(() => '/s', (i) => 1e6 + i) },
  'gated-injection-beside-fields': { touches: 'constant', schema: (n) => flat(n, { on: num, s: { ...num, ...inject }, t: { ...num, ...active('../on === 1') } }), value: (n) => ({ ...keyed(n, (i) => i), on: 1, s: 1, t: 1 }), input: write(() => '/s', (i) => 1e6 + i) },
  'formula-reads-undeclared-name': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { derived: '../m + 1' } } }), value: (n) => ({ ...keyed(n, (i) => i), m: 1 }), input: (root, _, merge) => (i) => root.setValue({ m: 1e6 + i }, merge) },
  'watch-reads-undeclared-name': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { watch: '../m' } } }), value: (n) => ({ ...keyed(n, (i) => i), m: 1 }), input: (root, _, merge) => (i) => root.setValue({ m: 1e6 + i }, merge) },
  'extra-key-beside-key-readers': { touches: 'constant', schema: keyReaders, value: (n) => keyed(n, (i) => i, 'm'), input: mergeOne('m0') },
  'merge-one-extra-key-beside-extras': { touches: 'constant', schema: () => flat(1), value: (n) => ({ f0: 1, ...keyed(n, (i) => i, 'e') }), input: mergeOne('e0') },
  'extra-key-beside-absent-names': { touches: 'n', schema: absentNames, value: extras, input: (root, _, merge) => (i) => root.setValue({ box: { e0: 1e6 + i } }, merge) },
  'extra-key-beside-absent-names-a-formula-reads': { touches: 'n', schema: (n) => absentNames(n, { d: formula('Object.keys(../box || {}).length + (../box).e0') }), value: extras, input: (root, _, merge) => (i) => root.setValue({ box: { e0: 1e6 + i } }, merge) },
  'first-reader-of-absent-names-beside-extras': { touches: 'n', schema: (n) => absentNames(n, { rows: { type: 'array', items: { type: 'object', properties: { d: formula('Object.keys(/box || {}).length') } } } }), value: extras, input: (root) => { const rows = root.find('/rows'); return (i) => (i % 2 ? rows.remove(0) : rows.push({})); } },
  'absent-names-beside-extras-after-a-stopped-input': { touches: 'n', schema: (n) => ({ type: 'object', properties: { on: num, box: flat(n, { x: num, a: formula('/on * (../a + 1)') }), d: formula('(../box || {}).x + 1') } }), value: (n) => ({ on: 0, box: { ...extras(n).box, a: 0 } }), input: (root) => (i) => { assert.throws(() => root.find('/on').setValue(1)); root.find('/box/x').setValue(1e6 + i); } },
  'merge-one-key-beside-rows': { touches: 'constant', schema: () => ({ type: 'object', properties: { x: num, rows: { type: 'array', items: row } } }), value: (n) => ({ x: 1, rows: Array.from({ length: n }, (_, i) => ({ a: i })) }), input: mergeOne('x') },
  'formula-reads-wide-object': { touches: 'constant', schema: (n) => ({ type: 'object', properties: { o: flat(n), d: formula('Object.keys(../o || {}).length + (../o).f0') } }), value: (n) => ({ o: keyed(n, (i) => i) }), input: write(() => '/o/f0', (i) => 1e6 + i) },
  'formula-chain': { touches: 'n', schema: (n) => formulas(n, (i) => `../d${i - 1} + 1`), value: () => ({ d0: 1 }), input: write(() => '/d0', (i) => 1e6 + i) },
  'formula-ladder': { touches: 'n', schema: (n) => formulas(n, (i) => (i === 1 ? '../d0 + 1' : `(../d${i - 1} + ../d${i - 2}) % 1000003`)), value: () => ({ d0: 1 }), input: write(() => '/d0', (i) => 1e3 + i) },
  'mixed-chain-beside-fields': { touches: 'constant', schema: (n) => flat(n, mixedChain(16)), value: (n) => ({ ...keyed(n, (i) => i), o: { d0: 1, ...keyed(16, (i) => i, 'g') } }), input: write(() => '/o/d0', (i) => 1e6 + i) },
  'injection-chain-beside-fields': { touches: 'constant', schema: (n) => flat(n, { ...keyed(16, passOn, 's'), s16: num }), value: (n) => ({ ...keyed(n, (i) => i), ...keyed(17, () => 0, 's') }), input: write(() => '/s0', (i) => 1e6 + i) },
  'condition-chain': { touches: 'n', schema: (n) => ({ type: 'object', properties: { ...formulas(n, (i) => `../d${i - 1} + 1`).properties, ...keyed(n, (i) => ({ ...num, ...active(`../d${i} % 2 === 0`) }), 'g') } }), value: (n) => ({ d0: 1, ...keyed(n, (i) => i, 'g') }), input: write(() => '/d0', (i) => 1e6 + i) },
  'overwrite-brings-hidden-fields': { touches: 'n', schema: hiding, value: () => ({}), input: (root, n) => { const p = { c: 1, ...keyed(n, (i) => i) }; return (i) => root.setValue(i % 2 ? {} : { p }); } },
  'merge-brings-hidden-fields': { touches: 'n', schema: hiding, value: () => ({}), input: (root, n, merge) => { const p = { c: 1, ...keyed(n, (i) => i) }; return (i) => root.setValue({ p: i % 2 ? undefined : p }, merge); } },
  'object-beside-rows': { touches: 'constant', schema: () => list(row, { o: { type: 'object', properties: { a: num, h: { ...num, ...active('/on === 2') } } } }), value: (n) => ({ ...rows(n, (i) => ({ a: i })), o: { a: 1 } }), input: write(() => '/o', (i) => ({ a: 1e6 + i })) },
  'rows-in-place-of-a-number': { touches: 'n', schema: () => ({ type: 'object', properties: replacing({ type: 'array', items: gatedRow }) }), value: () => numbered, input: (root, n, merge) => replace(gatedRows(n))(root, n, merge) },
  'object-with-rows-in-place-of-a-number': { touches: 'n', schema: () => ({ type: 'object', properties: replacing({ type: 'object', properties: { k: { type: 'array', items: gatedRow } } }) }), value: () => numbered, input: (root, n, merge) => replace({ k: gatedRows(n) })(root, n, merge) },
  'few-rows-in-place-of-a-number-beside-fields': { touches: 'constant', schema: (n) => flat(n, replacing({ type: 'array', items: gatedRow })), value: (n) => ({ ...keyed(n, (i) => i), ...numbered }), input: replace(gatedRows(4)) },
  'number-in-place-of-a-hidden-list': { touches: 'constant', schema: () => taking, value: (n) => ({ phase: 2, place: counted(n) }), input: (root) => { const node = root.find('/phase'); node.setValue(0); return (i) => node.setValue(i % 2); } },
  'number-in-place-of-a-text-that-holds-a-list': { touches: 'constant', schema: () => taking, value: (n) => ({ phase: 3, place: counted(n) }), input: write(() => '/phase', (i) => (i % 2 ? 1 : 3)) },
  'injected-row-of-a-hidden-list': { touches: 'constant', schema: () => ({ type: 'object', properties: { a: num, s: { ...num, controls: { inject: (value: number) => ({ '/p/0': value }) } }, p: { ...active('/a === 1'), allOf: [{ items: num }, { properties: { x: num } }] } } }), value: (n) => ({ a: 0, s: 0, p: counted(n) }), input: write(() => '/s', (i) => 1e6 + i) },
  'place-in-a-list-that-one-input-edits': { touches: 'n', schema: () => ({ type: 'object', properties: { s: { ...num, controls: { inject: (value: number) => ({ '/p/0': value }) } }, p: { type: 'array', items: num, options: { terminal: true } } } }), value: (n) => ({ s: 0, p: counted(n) }), input: write(() => '/s', (i) => 1e6 + i) },
  'field-beside-a-number-that-hides-a-list': { touches: 'constant', schema: () => ({ ...taking, properties: { phase: num, side: num } }), value: (n) => ({ phase: 1, side: 0, place: counted(n) }), input: write(() => '/side', (i) => 1e6 + i) },
  'field-whose-parent-gives-settings-to-every-child': { touches: 'constant', schema: (n) => ({ ...flat(n), controls: { fields: [{ targets: Object.keys(keyed(n, () => 0)), controls: { readOnly: '/f0 === -1' } }, { targets: ['f1'], controls: { active: './f0 % 2 === 0' } }] } }), value: (n) => keyed(n, (i) => i), input: write(() => '/f2', (i) => 1e6 + i) },
  'row-whose-list-gives-a-formula-to-its-child': { touches: 'constant', schema: () => list({ type: 'object', properties: { a: num, d: num }, controls: { fields: [{ targets: ['d'], controls: { derived: './a + 1' } }] } }), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'flags-read-rows-in-two-ways': readingRowsInTwoWays('visible'),
  'conditions-read-rows-in-two-ways': readingRowsInTwoWays('active'),
  'type-read-in-one-row': { touches: 'constant', schema: () => list({ type: 'object', properties: { a: num, h: { ...num, default: 1, ...active("typeof ../a === 'number'") } } }), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => (i % 2 ? undefined : 1)) },
  'length-read-in-every-row': { touches: 'n', schema: () => list({ type: 'object', properties: { a: num, h: { ...num, default: 1, ...active('(../../../rows).length > 1') } } }), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'context-key-no-row-reads': { touches: 'n', isUnchanged: true, schema: () => list({ type: 'object', properties: { a: num, h: { ...num, default: 1, ...active('@.on === true') } } }), value: (n) => rows(n, (i) => ({ a: i })), input: (root, _, _merge, setContext) => (i) => setContext(root, { on: true, other: i }) },
  'field-in-one-row': { touches: 'constant', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i, b: i, c: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'field-in-one-row-whose-rows-read-a-place-of-their-list': { touches: 'constant', schema: () => list({ type: 'object', properties: { a: num, h: { ...num, ...active('/rows/1/b === 1') } } }), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'field-in-one-row-of-a-trimmed-list': { touches: 'constant', schema: () => ({ type: 'object', properties: { rows: { type: 'array', items: row, options: { omitTrailingEmpty: true } } } }), value: (n) => ({ rows: rows(n, (i) => ({ a: i })).rows }), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'empty-row-before-the-end-of-a-trimmed-list': { touches: 'constant', isUnchanged: true, schema: () => ({ type: 'object', properties: { rows: { type: 'array', items: { type: ['string', 'null'] }, options: { omitTrailingEmpty: true } } } }), value: (n) => ({ rows: Array.from({ length: n }, (_, i) => (i < n - 2 ? 'x' + i : '')) }), input: write((n) => `/rows/${n - 2}`, (i) => (i % 2 ? '' : null)) },
  'field-in-one-row-of-a-trimmed-list-with-empty-rows': { touches: 'constant', schema: () => ({ type: 'object', properties: { rows: { type: 'array', items: row, options: { omitTrailingEmpty: true } } } }), value: (n) => ({ rows: rows(n, (i) => (i < n - 2 ? { a: i } : {})).rows }), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'field-beside-a-trimmed-list-whose-handler-does-not-run': { touches: 'constant', schema: (n) => ({ type: 'object', properties: { box: flat(n), rows: { type: 'array', items: { type: ['string', 'null'] }, options: { omitTrailingEmpty: true }, controls: { inject: () => undefined } } } }), value: (n) => ({ box: keyed(n, (i) => i), rows: ['x', ''] }), input: (root, _, merge) => (i) => root.setValue({ box: { f0: 1e6 + i }, rows: ['x', i % 2 ? '' : null] }, merge) },
  'formula-in-one-row': { touches: 'constant', schema: () => list(formulaRow), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'fragment-in-one-row': { touches: 'constant', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: i % 2, a: i })), input: write((n) => `/rows/${middle(n)}/k`, (i) => i % 2) },
  'branch-in-one-row': { touches: 'constant', schema: () => list(taggedRow), value: (n) => rows(n, (i) => ({ kind: i % 2 ? 'x' : 'y', a: i })), input: write((n) => `/rows/${middle(n)}/kind`, (i) => (i % 2 ? 'x' : 'y')) },
  'last-row': { touches: 'constant', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.pop() : node.push({ a: i })); } },
  'last-row-with-fragment': { touches: 'constant', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: 1, a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.pop() : node.push({ k: 1, v: 3 })); } },
  'first-row': { touches: 'n', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i })), input: moveRows },
  'last-row-beside-a-place-reader': { touches: 'constant', schema: () => list(row, placeReader), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${n - 1}/a`, (i) => 1e6 + i) },
  'first-row-beside-a-place-reader': { touches: 'n', schema: () => list(row, placeReader), value: (n) => rows(n, (i) => ({ a: i })), input: moveRows },
  'move-among-recursive-readers': movingChildren('n'),
  'move-beside-recursive-readers': movingChildren('constant'),
  'open-recursive-rows': {
    touches: 'n',
    schema: () => {
      const node = { $ref: '#/$defs/node' };
      const next = { ...node, ...active('/on === 1 && ../a === 1') };
      return {
        ...list(node),
        $defs: { node: { type: 'object', properties: { a: num, next } } },
      };
    },
    value: (n) => rows(n, () => ({ a: 1, next: { a: 0 } })),
    input: write(() => '/on', (i) => i % 2),
  },
  'read-many-fields-at-one-position': {
    touches: 'n',
    schema: (n) => {
      const next = { $ref: '#/$defs/node' };
      const r = { type: 'array', items: flat(n) };
      return {
        type: 'object',
        properties: { top: next, ...keyed(n, (i) => formula(`/top/next/next/r/0/f${i} + 1`), 'd') },
        $defs: { node: { type: ['object', 'null'], properties: { r, next } } },
      };
    },
    value: (n) => ({ top: { next: { next: { r: [keyed(n, (i) => i)], next: null } } } }),
  },
  'read-above-deep-recursion': {
    touches: 'n',
    schema: () => {
      const next = { $ref: '#/$defs/node' };
      return {
        type: 'object', properties: { top: next, seen: formula('((/top) || {}).x') },
        $defs: { node: { type: ['object', 'null'], properties: { x: num, next } } },
      };
    },
    value: (n) => {
      let top: object | null = null;
      for (let x = 0; x < n; x++) top = { x, next: top };
      return { top };
    },
    input: write((n) => '/top' + '/next'.repeat(n - 1) + '/x', (i) => 1e6 + i),
  },
  'row-beside-rows-that-read-the-first': { touches: 'constant', schema: () => list({ type: 'object', properties: { a: num, d: formula('/rows/0/a + 1') } }), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'place-read-in-a-list-that-hides': { touches: 'n', schema: () => ({ type: 'object', properties: { on: num, rows: { type: 'array', items: row, ...active('/on === 1') }, ...placeReader } }), value: (n) => rows(n, (i) => ({ a: i })), input: write(() => '/on', (i) => i % 2) },
  'quiet-field-beside-readers-of-many-rows': { touches: 'constant', isUnchanged: true, schema: () => ({ type: 'object', properties: { x: quietText, anchor: { type: 'array', items: num }, rows: { type: 'array', items: { type: 'object', properties: { d: formula('/x === undefined ? (/anchor/0) + 1 : 2') } } } } }), value: (n) => ({ anchor: [3], rows: counted(n).map((v) => ({ v })) }), input: writeQuietly('/x') },
  'quiet-field-beside-a-place-reader-and-many-rows': { touches: 'constant', isUnchanged: true, schema: () => ({ type: 'object', properties: { outer: { type: 'array', items: { type: 'object', properties: { x: quietText, inner: { type: 'array', items: { type: 'object', properties: { d: formula('../../../x === undefined ? 1 : 2') } } } } } }, d: formula('/outer/0/x === undefined ? 1 : 2') } }), value: (n) => ({ outer: [{ inner: counted(n).map((v) => ({ v })) }] }), input: writeQuietly('/outer/0/x') },
  'extra-key-beside-place-readers': { touches: 'constant', schema: (n) => ({ type: 'object', properties: { outer: { type: 'array', items: { type: 'object', properties: { inner: { type: 'array', items: { type: 'object', properties: { v: num } } } } } }, ...keyed(n, (i) => formula(`/outer/0/inner/${i}/v + 1`), 'd') } }), value: (n) => ({ outer: [{ inner: counted(n).map((v) => ({ v })) }] }), input: (root, _, merge) => { const node = root.find('/outer/0'); return (i) => node.setValue({ tag: 1e6 + i }, merge); } },
  'row-of-a-trimmed-list-beside-place-readers': { touches: 'n', schema: (n) => ({ type: 'object', properties: { rows: { type: 'array', items: num, options: { omitTrailingEmpty: true } }, ...keyed(n, (i) => formula(`/rows/${i} + 1`), 'd') } }), value: (n) => ({ rows: counted(n) }), input: write((n) => `/rows/${n - 1}`, (i) => 1e6 + i) },
  'row-beside-a-list-another-row-reads-whole': readingOneInnerList((root) => root),
  'row-that-left-the-place-a-formula-reads': readingOneInnerList((root) => { root.find('/outer').insert(0, { inner: [{ v: 44 }] }); return root; }),
  'row-beside-a-trimmed-list-another-row-reads': readingOneInnerList((root) => root, '(/outer/0/inner/0) === undefined ? 0 : 1', { omitTrailingEmpty: true }),
  'row-of-a-list-whose-last-reader-left': { touches: 'constant', schema: () => ({ type: 'object', properties: { outer: outerLists({}), readers: { type: 'array', items: { type: 'object', properties: { d: formula('(/outer/0/inner).length + 1') } } } } }), value: (n) => ({ outer: [{ inner: counted(n).map((v) => ({ v })) }], readers: [{}] }), input: (root) => { root.find('/readers').remove(0); const node = root.find('/outer/0/inner/0/v'); return (i) => node.setValue(1e6 + i); } },
  'undeclared-key-of-a-place-beside-rows': { touches: 'constant', schema: () => list(row, { mark: { ...num, default: 1, ...active('/rows/0/u === 1') } }), value: (n) => rows(n, (i) => ({ a: i })), input: (root, _, merge) => { const node = root.find('/rows/0'); return (i) => node.setValue({ u: i % 2 }, merge); } },
  'row-at-a-place-a-condition-awaits': { touches: 'constant', schema: (n) => list(row, { none: { ...num, default: 1, ...active(`/rows/${n} === undefined`) } }), value: (n) => rows(n, (i) => ({ a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.pop() : node.push({ a: i })); } },
  'place-that-shapes-its-list': { touches: 'n', schema: () => ({ ...list(row), allOf: [{ ...active('/rows/0/a === 1'), properties: { rows: { items: { type: 'object', properties: { z: { ...num, default: 5 } } } } } }] }), value: (n) => rows(n, (i) => ({ a: i })), input: write(() => '/rows/0/a', (i) => i % 2) },
  'last-row-of-a-trimmed-list-read-at-its-end': { touches: 'constant', schema: () => ({ type: 'object', properties: { outer: { ...outerLists({}), options: { omitTrailingEmpty: true } }, see: { ...num, default: 1, ...active('/outer/1 !== undefined') } } }), value: (n) => ({ outer: [{ inner: counted(n).map((v) => ({ v })) }] }), input: (root) => { const node = root.find('/outer'); return (i) => (i % 2 ? node.pop() : node.push({ inner: [{ v: i }] })); } },
  'row-that-moves-between-two-read-places': { touches: 'constant', schema: () => ({ type: 'object', properties: { outer: { type: 'array', items: { type: 'object', properties: { inner: { type: 'object' } } } }, ...keyed(2, (i) => ({ ...num, ...active(`/outer/${i} !== undefined`) }), 'see') } }), value: (n) => ({ outer: [{ inner: keyed(n, (i) => i) }, {}] }), input: (root) => { const node = root.find('/outer'); return (i) => (i % 2 ? node.remove(0) : node.insert(0, {})); } },
  'field-beside-formulas': { touches: 'constant', schema: deep, value: deepValue, input: write(() => `/branch${'/next'.repeat(10)}/changed`, (i) => 1e6 + i) },
  'field-beside-flags': { touches: 'constant', schema: (n) => ({ type: 'object', properties: { x: num, source: num, ...keyed(n, () => ({ ...num, controls: { visible: '../source === 1' } })) } }), value: (n) => ({ x: 1, source: 1, ...keyed(n, (i) => i) }), input: write(() => '/x', (i) => 1e6 + i) },
  'first-of-few-rows-beside-fields': { touches: 'constant', schema: (n) => flat(n, { list: { type: 'array', items: num } }), value: (n) => ({ ...keyed(n, (i) => i), list: sixteen }), input: (root) => { const node = root.find('/list'); return (i) => (i % 2 ? node.remove(0) : node.insert(0, -1)); } },
  'reset-beside-fields': { touches: 'constant', schema: (n) => flat(n, { scope: flat(16) }), value: (n) => ({ ...keyed(n, (i) => i), scope: keyed(16, () => 0) }), input: (root) => { const node = root.find('/scope'); return (i) => (i % 2 ? node.resetSubtree() : node.setValue(keyed(16, () => 1e6 + i))); } },
  'watchers-beside-subscribers': { touches: 'constant', schema: (n) => flat(n, { anchor: num, ...watchers({ ...num, controls: { watch: ['../anchor'] } }) }), value: (n) => ({ ...keyed(n, (i) => i), anchor: 0, ...watchers(0) }), input: (root, n) => { for (const name of [...Array(n).keys()].map((i) => `f${i}`).concat(Object.keys(watchers(0)))) root.find(`/${name}`).subscribe(() => {}); return write(() => '/anchor', (i) => 1e6 + i)(root, n); } },
  'same-context-after-every-row-showed': { touches: 'constant', isUnchanged: true, schema: () => list({ type: 'object', properties: { a: num, h: { ...num, default: 1, ...active('@.on === true') } } }), value: (n) => rows(n, (i) => ({ a: i })), input: (root, _, _merge, setContext) => { setContext(root, { on: true }); return () => setContext(root, { on: true }); } },
  'context-beside-fields': { touches: 'constant', schema: (n) => flat(n, { reader: { ...num, controls: { derived: '@.shown' } } }), value: (n) => keyed(n, (i) => i), input: (root, _, _merge, setContext) => (i) => setContext(root, { shown: 1e6 + i }) },
  'overwrite-one-change': { touches: 'n', schema: (n) => ({ type: 'object', properties: { source: num, changed: num, ...keyed(n, () => ({ ...num, controls: { derived: '../source + 1' } })) } }), value: (n) => ({ source: 1, changed: 1, ...keyed(n, () => 1) }), input: (root, n) => { const value = { source: 1, ...keyed(n, () => 1) }; return (i) => root.setValue({ ...value, changed: 1e6 + i }); } },
  'batch-of-fields': { touches: 'n', schema: flat, value: (n) => keyed(n, () => 0), input: (root, n) => { const nodes = Array.from({ length: n }, (_, i) => root.find(`/f${i}`)); return (i) => root.batch(() => { for (const node of nodes) node.setValue(1e6 + i); }); } },
  'load-defaults': { touches: 'n', schema: (n) => ({ type: 'object', properties: keyed(n, () => ({ ...num, default: 1 })) }), value: () => ({}) },
  'load-visible-fields': { touches: 'n', schema: (n) => ({ type: 'object', properties: keyed(n, () => ({ ...num, controls: { visible: 'true' } })) }), value: (n) => keyed(n, (i) => i) },
  'add-row-below-recurring-pieces': {
    touches: 'n',
    schema: recurringPieces,
    value: () => ({ c0: 1, top: { v: 1, next: null, rows: [{ v: 1, next: null }] } }),
    input: (root) => (i) => (i % 2 ? root.find('/top/rows').pop() : root.find('/top/rows').push({ v: 2, next: null })),
  },
  'load-branch-with-choices': { touches: 'n', schema: branchWithChoices, value: () => ({ p: { z: 1 } }) },
  'load-recursive-rows': { touches: 'n', schema: () => ({ ...recursiveRow, $defs: { branch: recursiveRow } }), value: recursiveRows },
  'load-key-readers': { touches: 'n', schema: keyReaders, value: (n) => keyed(n, (i) => i, 'm') },
  'load-fields': { touches: 'n', schema: flat, value: (n) => keyed(n, (i) => i) },
  'load-rows-with-fragment': { touches: 'n', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: i % 2, a: i })) },
};
