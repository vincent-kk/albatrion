import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { buildFieldNodeTree, mountFieldNode } from '../../../../surface';
import { blueprint } from '../../../processes/compile';
import { compileSchema } from '../compileSchema';
import { step } from '../step';
import type { Schema } from '../types';
import {
  type LiteralKindWitness,
  compareLiteralKindHistory,
} from './fixtures/compareLiteralKindHistory';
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
const cases: readonly LiteralKindWitness[] = [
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
    engineValues: [1, '1', 1],
  },
  {
    name: 'H2: conflicting gated kinds retain the first selected row without a value',
    schema: conflictForm,
    keepsSource: true,
    source: value('hi', 'text'),
    writes: [
      { path: '/mode', value: 'both' },
      { path: '/mode', value: 'text' },
    ],
    expected: [
      [['string'], 'string', 'hi'],
      [['string'], 'string', undefined, true],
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
    name: 'H3: a container literal gives no kind to a container source',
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
    engineValues: [{ a: 2 }, 'b', 'b'],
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
    engineValues: [1],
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
    name: 'an empty enum leaves the const as the first kind in a fixed conflict',
    schema: field({ const: 'a', enum: [] }, { properties: { x: number } }),
    source: value(1),
    keepsSource: true,
    expected: [[['string'], 'string', undefined, true]],
  },
  {
    name: 'retains the first literal row when an empty enum leaves a usable const',
    schema: field(
      { const: 'a', enum: [] },
      { properties: { x: number } },
      when('on', { title: 'Overlay' }),
    ),
    source: value(1),
    keepsSource: true,
    writes: [{ path: '/mode', value: 'on' }],
    expected: [
      [['string'], 'string', undefined, true],
      [['string'], 'string', undefined, true],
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

it.each(cases)('$name', compareLiteralKindHistory);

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

it('keeps an unusable pool undetermined unless a piece with a condition states a type', () => {
  const chosen = field({
    ...mixed,
    allOf: [{ type: 'string', controls: { active: '../mode === "on"' } }],
  });
  expect(readConstruction(() => blueprint(chosen))).toEqual({
    status: 'constructs',
  });
  expect(readConstruction(() => compileSchema(chosen))).toEqual({
    status: 'constructs',
  });
  const schemas = [
    field({ nullable: true }),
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
      compareLiteralKindHistory({
        name: 'kind-giving pool',
        engineTypes: ['string'],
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
    compareLiteralKindHistory({
      name: 'pool split across declarations',
      schema: field({ const: 'a', allOf: [{ enum: enumeration }] }),
      source: value('a'),
      expected: [[['string'], 'string', 'a']],
    });
  }
});
