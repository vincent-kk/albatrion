import { expect, it } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode } from '@/schema-form/errors';

import { buildFieldNodeTree, mountFieldNode } from '../../../../surface';
import { blueprint } from '../../../blueprint';
import { compileSchema } from '../compileSchema';
import { step } from '../step';
import type { Kind, Reading, Result, Schema } from '../types';
import { kindEvidenceCells } from './fixtures/kindEvidenceCells';
import { readConstruction } from './fixtures/readConstruction';

/** Kind evidence used by the parent declarations in these witnesses. */
const string = { type: 'string' };
const number = { type: 'number' };
const boolean = { type: 'boolean' };
const mixed = { enum: ['a', 1] };

/** Put the tested property beside other authors at the same address. */
const field = (x: Schema, ...allOf: Schema[]) => ({
  type: 'object',
  properties: { mode: string, x },
  allOf,
});

/** Declare the kind at x when mode selects its parent fragment. */
const when = (mode: string, x: Schema) => ({
  controls: { active: './mode === "' + mode + '"' },
  properties: { x },
});

/** Supply the property and the condition input at a fresh load. */
const value = (x: unknown, mode = 'off') => ({ mode, x });

/** One expected reading after a load or write. */
type Expected = readonly [
  types: readonly Kind[],
  row: Reading['nodeType'],
  value: unknown,
  misfit?: true,
  replaces?: true,
];

/** One construction and settlement history for the tested property. */
interface Witness {
  /** A short name for the kind-evidence form. */
  name: string;
  /** A complete form document. */
  schema: Schema;
  /** The caller's load source. */
  source: unknown;
  /** Subsequent writes in operation order. */
  writes?: readonly { path: string; value: unknown }[];
  /** The accepted kinds, row and value after each operation. */
  expected: readonly Expected[];
}

/** A field with two independently gated kinds beside the mixed literal. */
const twoAncestors = field(mixed, when('text', string), {
  controls: { active: './mode === "count" || ./mode === "both"' },
  properties: { x: number },
});
const conflictForm = field(
  mixed,
  {
    controls: { active: './mode === "text" || ./mode === "both"' },
    properties: { x: string },
  },
  {
    controls: { active: './mode === "count" || ./mode === "both"' },
    properties: { x: number },
  },
);

/** D42 admits typeless lanes from other declarations and preserves existing evidence. */
const cases: readonly Witness[] = [
  {
    name: 'H1: uses a gated kind while the literal alone is selected',
    schema: field(mixed, when('on', string)),
    source: value(1),
    writes: [
      { path: '/mode', value: 'on' },
      { path: '/mode', value: 'off' },
    ],
    expected: [
      [['string'], 'string', '1'],
      [['string'], 'string', '1'],
      [['string'], 'string', '1'],
    ],
  },
  {
    name: 'H2: conflicting gated kinds retain the first selected row',
    schema: conflictForm,
    source: value('hi', 'text'),
    writes: [
      { path: '/mode', value: 'both' },
      { path: '/mode', value: 'text' },
    ],
    expected: [
      [['string'], 'string', 'hi'],
      [['string', 'number'], 'string', 'hi'],
      [['string'], 'string', 'hi'],
    ],
  },
  {
    name: 'H2: entering a scalar declaration replaces the static union row',
    schema: twoAncestors,
    source: value('hi'),
    writes: [{ path: '/mode', value: 'text' }],
    expected: [
      [['string', 'number'], 'union', 'hi'],
      [['string'], 'string', undefined, undefined, true],
    ],
  },
  {
    name: 'H3: a container literal never allows a container source',
    schema: field({ const: { a: 2 } }, when('on', string)),
    source: value({ a: 2 }),
    writes: [
      { path: '/x', value: 'b' },
      { path: '/mode', value: 'on' },
    ],
    expected: [
      [['string'], 'string', undefined, true],
      [['string'], 'string', 'b'],
      [['string'], 'string', 'b'],
    ],
  },
  {
    name: 'H3: a parent alternative keeps the fixed kind and accepts a scalar conversion',
    schema: { ...field(string), oneOf: [{ properties: { x: mixed } }] },
    source: value(1),
    writes: [{ path: '/x', value: 'b' }],
    expected: [
      [['string'], 'string', '1'],
      [['string'], 'string', 'b'],
    ],
  },
  {
    name: 'H4: unusable literals never add a kind to the authored union',
    schema: field(mixed, when('on', string), when('if', boolean)),
    source: value(1),
    expected: [[['string', 'boolean'], 'union', '1']],
  },
  {
    name: 'H5: separate declarations preserve the valid const evidence',
    schema: field({ const: 'a' }, { properties: { x: mixed } }),
    source: value('a'),
    expected: [[['string'], 'string', 'a']],
  },
  {
    name: 'keeps the existing numeric kind when the complete literal pool is mixed',
    schema: field(
      { const: 'a', ...mixed },
      { properties: { x: number } },
      when('on', { title: 'Overlay' }),
    ),
    source: value(1),
    writes: [{ path: '/mode', value: 'on' }],
    expected: [
      [['number'], 'number', 1],
      [['number'], 'number', 1],
    ],
  },
  {
    name: 'retains the first literal row when an empty enum leaves a usable const',
    schema: field(
      { const: 'a', enum: [] },
      { properties: { x: number } },
      when('on', { title: 'Overlay' }),
    ),
    source: value(1),
    writes: [{ path: '/mode', value: 'on' }],
    expected: [
      [['number'], 'string', 1],
      [['number'], 'string', 1],
    ],
  },
  {
    name: 'reads both gated kinds while an always-selected mixed pool supplies none',
    schema: field(
      { const: 'a', ...mixed },
      when('on', number),
      when('if', boolean),
    ),
    source: value(1),
    writes: [{ path: '/mode', value: 'on' }],
    expected: [
      [['number', 'boolean'], 'union', 1],
      [['number'], 'number', undefined, undefined, true],
    ],
  },
];

/** Observe each solved field in both implementations and compare its lifetime. */
function compareHistory({ schema, source, writes, expected }: Witness): void {
  const root = buildFieldNodeTree({ jsonSchema: schema });
  const find = () => root.find('/x');
  let handle: ReturnType<typeof find> | undefined;
  let instance: number | undefined;
  let result: Result | undefined;
  const operations = [
    { kind: 'load' as const, value: source },
    ...(writes ?? []),
  ];
  for (const [index, operation] of operations.entries()) {
    result = step(schema, result?.state, operation);
    const reading = result.readings.get('/x');
    const apply = () => {
      if ('kind' in operation) mountFieldNode(root, operation.value);
      else root.find(operation.path)?.setValue(operation.value);
    };
    if (reading?.hasTypeConflict)
      expect(apply).toThrow('Active declarations conflict at /x');
    else apply();
    const node = find();
    if (!node || !reading) throw new Error('Expected a live x field');
    const [types, row, local, isMisfit, doesReplace] = expected[index];
    expect(reading.isLive).toBe(true);
    expect([
      reading.types,
      reading.nodeType,
      reading.value,
      reading.isMisfit,
    ]).toEqual([types, row, local, isMisfit]);
    expect([node.type, node.value, node.isMisfit]).toEqual([
      row,
      local,
      isMisfit ?? false,
    ]);
    if (handle) expect(node !== handle).toBe(doesReplace ?? false);
    if (instance !== undefined)
      expect(reading.instance !== instance).toBe(doesReplace ?? false);
    handle = node;
    instance = reading.instance;
    const hint = node.jsonSchema;
    if (typeof hint === 'boolean')
      throw new Error('Expected an effective schema');
    const accepted = isArray(hint.type) ? [...hint.type] : [hint.type];
    if (hint.nullable && !accepted.includes('null')) accepted.push('null');
    expect(accepted).toEqual(types);
  }
}

it.each(cases)('$name', compareHistory);

it('reads every generated slot with an independent gated kind', () => {
  const generated = kindEvidenceCells().filter(
    ({ hasGatedKind }) => hasGatedKind,
  );
  expect(generated).toHaveLength(54);
  for (const { name, schema } of generated) {
    const path = name.startsWith('property/') ? '/x' : '/list/0';
    const kind = name.includes('/container-const/') ? 'object' : 'string';
    const item = kind === 'object' ? { a: 2 } : 'a';
    const source =
      path === '/x' ? { mode: 'on', x: item } : { mode: 'on', list: [item] };
    const root = buildFieldNodeTree({ jsonSchema: schema });
    mountFieldNode(root, source);
    const node = root.find(path);
    const result = step(schema, undefined, { kind: 'load', value: source });
    const reading = result.readings.get(path);
    expect(reading, name).toMatchObject({
      isLive: true,
      types: [kind],
      nodeType: kind,
    });
    expect(node, name).toBeDefined();
    expect(node?.type, name).toBe(kind);
    expect(node?.value, name).toEqual(reading?.value);
    expect(node?.isMisfit, name).toBe(reading?.isMisfit ?? false);
    expect(node?.jsonSchema, name).not.toHaveProperty('nullable');
    expect(
      result.state.committedCallbacks?.schemas.get(path)?.jsonSchema,
      name,
    ).not.toHaveProperty('nullable');
  }
});

it('keeps an unusable pool or gated in-field evidence undetermined', () => {
  const schemas = [
    field({ nullable: true }),
    field({
      ...mixed,
      allOf: [{ type: 'string', controls: { active: '../mode === "on"' } }],
    }),
    ...[
      { const: 'a', ...mixed },
      { const: 1, enum: ['a'] },
    ].flatMap(({ const: constant, enum: values }) => [
      field({ const: constant, enum: values }),
      field({ allOf: [{ const: constant, enum: values }] }),
      field({ const: constant, allOf: [{ enum: values }] }),
    ]),
  ];
  for (const schema of schemas) {
    const expected = {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/properties/x',
    };
    expect(readConstruction(() => blueprint(schema))).toEqual(expected);
    expect(readConstruction(() => compileSchema(schema))).toEqual(expected);
  }
});

it('keeps the pooled evidence of a const beside an empty or null-only enum', () => {
  for (const [enumeration, nullable] of [
    [[], false],
    [[null], true],
  ] as const) {
    for (const schema of [
      field({ const: 'a', enum: enumeration }),
      field({ allOf: [{ const: 'a', enum: enumeration }] }),
    ])
      compareHistory({
        name: 'kind-giving pool',
        schema,
        source: value('a'),
        expected: [
          [
            [
              ...(nullable
                ? (['string', 'null'] as const)
                : (['string'] as const)),
            ],
            'string',
            'a',
          ],
        ],
      });
    compareHistory({
      name: 'pool split across declarations',
      schema: field({ const: 'a', allOf: [{ enum: enumeration }] }),
      source: value('a'),
      expected: [[['string'], 'string', 'a']],
    });
  }
});
