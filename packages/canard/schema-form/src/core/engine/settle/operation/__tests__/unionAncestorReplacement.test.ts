import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { unionReplacementForm } from '../../../__tests__/fixtures/unionReplacementForm';
import { readReferenceInactiveSources } from '../../../__tests__/step-reference/readReferenceInactiveSources';
import { step } from '../../../__tests__/step-reference/step';
import type { Result, Schema } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import type { FieldPath } from '../../types/address';
import { readHeldSource } from '../../utils/sources/readHeldSource';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** Public path-write transport for a rejected array with no published index. */
const indexWriter: Schema = {
  type: 'number',
  controls: {
    injectTo: (value: unknown) =>
      typeof value === 'number' ? { '../p/0': value } : {},
  },
};

const schema: Schema = {
  ...unionReplacementForm.schema,
  properties: {
    ...unionReplacementForm.schema.properties,
    indexWriter,
    p: {
      ...unionReplacementForm.schema.properties.p,
      type: ['object', 'array', 'number'],
    },
  },
  allOf: [
    ...unionReplacementForm.schema.allOf,
    {
      controls: { active: './mode === "n"' },
      properties: { p: { type: 'number' } },
    },
  ],
};

/** Reads at one operation boundary: source, misfit, value and inactive values. */
type Reading = readonly [
  unknown,
  boolean,
  unknown,
  Readonly<Record<string, unknown>>,
];

/** One typed descendant or kind-selection write. */
type Write = readonly [FieldPath, unknown];

const object: Write = [['mode'], 'o'];
const array: Write = [['mode'], 'a'];
const property: Write = [['p', 'x'], 1];
const index: Write = [['p', 0], 7];

const rejectedObject: Reading = [{ y: 5 }, true, [], { '/p/x': '2' }];
const acceptedObject: Reading = [{}, false, { x: 1 }, {}];
const readArray: Reading = [[3], false, [3], { '/p/x': '2' }];
const rejectedArray: Reading = [[3], true, { x: 2 }, { '/p/0': 3 }];

/**
 * Write through a live occurrence, or submit the typed path when its index has no record.
 * @param root - Mounted public tree.
 * @param path - Typed data address below the root.
 * @param value - Proposed source at the address.
 * @returns The pointer sent to the reference.
 */
function writeAt(root: FieldNode, path: FieldPath, value: unknown): string {
  const pointer = '/' + path.join('/');
  const node = root.find(pointer);
  if (node?.isActive) node.setValue(value);
  else {
    const writer = root.find('/indexWriter');
    if (pointer !== '/p/0' || !writer) throw Error('Missing ' + pointer);
    writer.setValue(value);
  }
  return pointer;
}

it.each([
  {
    title: 'the property write replaces a scalar',
    data: unionReplacementForm.data,
    writes: [[['p'], 4], object, property] satisfies Write[],
    readings: [
      rejectedObject,
      [4, true, [], { '/p/x': '2' }],
      [4, true, { x: 2 }, {}],
      acceptedObject,
    ],
  },
  {
    title: 'the property write replaces an installed array',
    data: unionReplacementForm.data,
    writes: [[['p'], [3]], object, property] satisfies Write[],
    readings: [
      rejectedObject,
      readArray,
      rejectedArray,
      [{}, false, { x: 1 }, { '/p/0': 3 }],
    ],
  },
  {
    title: 'the index write replaces an object envelope',
    data: { mode: 'o', p: { x: '2', y: 5 } },
    writes: [array, index, object],
    readings: [
      [{ y: 5 }, false, { x: 2, y: 5 }, {}],
      rejectedObject,
      [[7], false, [7], { '/p/x': '2' }],
      [[7], true, { x: 2 }, { '/p/0': 7 }],
    ],
  },
  {
    title: 'old items stay kept when selection returns to the replaced array',
    data: { mode: 'a', p: [1, 2] },
    writes: [object, property, array],
    readings: [
      [[1, 2], false, [1, 2], {}],
      [[1, 2], true, {}, { '/p/0': 1, '/p/1': 2 }],
      [{}, false, { x: 1 }, { '/p/0': 1, '/p/1': 2 }],
      [{}, true, [], { '/p/x': 1, '/p/0': 1, '/p/1': 2 }],
    ],
  },
])('$title', ({ data, writes, readings }) => {
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: data });
  let reference: Result | undefined;
  for (const [ordinal, write] of [undefined, ...writes].entries()) {
    if (write) {
      const [path, value] = write;
      const pointer = writeAt(root, path, value);
      reference = step(schema, reference?.state, { path: pointer, value });
    } else reference = step(schema, undefined, { kind: 'load', value: data });
    expect(reference.error).toBeUndefined();
    const p = root.find('/p');
    const field = reference.readings.get('/p');
    if (!p || !field) throw Error('Missing union');
    expect
      .soft(
        [
          p.source,
          p.isMisfit,
          p.value,
          Object.fromEntries(
            p.inactiveValues.map(({ path, value }) => [path, value]),
          ),
        ],
        'engine boundary ' + ordinal,
      )
      .toStrictEqual(readings[ordinal]);
    expect
      .soft(
        [
          field.keptSource,
          field.isMisfit === true,
          field.value,
          Object.fromEntries(readReferenceInactiveSources(reference.readings)),
        ],
        'reference boundary ' + ordinal,
      )
      .toStrictEqual(readings[ordinal]);
  }
});

it.each([
  {
    previous: 'object',
    mode: 'o',
    p: { x: 2, y: 5 },
    child: property,
    object: { y: 5 },
    array: undefined,
    source: { y: 5 },
  },
  {
    previous: 'object',
    mode: 'a',
    p: { x: 2, y: 5 },
    child: index,
    object: undefined,
    array: { length: 1, rawExtras: [] },
    source: [7],
  },
  {
    previous: 'array with extras',
    mode: 'o',
    p: [2, 5],
    child: property,
    object: {},
    array: undefined,
    source: {},
  },
  {
    previous: 'array with extras',
    mode: 'a',
    p: [2, 5],
    child: index,
    object: undefined,
    array: { length: 2, rawExtras: [{ index: 1, value: 5 }] },
    source: [7, 5],
  },
  {
    previous: 'scalar',
    mode: 'o',
    p: 5,
    child: property,
    object: {},
    array: undefined,
    source: {},
  },
  {
    previous: 'scalar',
    mode: 'a',
    p: 5,
    child: index,
    object: undefined,
    array: { length: 1, rawExtras: [] },
    source: [7],
  },
  {
    previous: 'absence',
    mode: 'o',
    p: undefined,
    child: property,
    object: {},
    array: undefined,
    source: {},
  },
  {
    previous: 'absence',
    mode: 'a',
    p: undefined,
    child: index,
    object: undefined,
    array: { length: 1, rawExtras: [] },
    source: [7],
  },
])(
  'stores the own source after a child write in mode $mode over $previous',
  (row) => {
    const tupleSchema: Schema = {
      ...schema,
      properties: {
        mode: { type: 'string' },
        indexWriter,
        p: {
          type: ['object', 'array', 'number'],
          properties: { x: { type: 'number' } },
          prefixItems: [{ type: 'number' }],
        },
      },
    };
    const data = { mode: row.mode, p: row.p };
    const root = nodeFromJSONSchema({
      jsonSchema: tupleSchema,
      defaultValue: data,
    });
    const plan = blueprint(tupleSchema);
    const state = createSettlementState(plan, {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    operation(state, {
      kind: 'load',
      scope: 'mount',
      option: WriteOption.None,
      value: copyCallerInput(data, state.blueprint.root),
    });
    const [path, value] = row.child;
    writeAt(root, path, value);
    const outcome = operation(state, {
      kind: 'write',
      write: callerWrite({ path }, copyCallerInput(value), WriteOption.None),
    });
    if (outcome.kind !== 'settled') throw Error('Expected a settled operation');
    const field = [...outcome.published.fields.values()].find(
      (reading) => reading.context.dataPath === '/p',
    );
    if (field?.slot === undefined) throw Error('Missing /p binding');
    const stored = state.sources.get(field.slot);
    if (!stored) throw Error('Missing stored source');
    expect([
      stored.rawContainer,
      stored.value,
      stored.object,
      stored.array,
    ]).toStrictEqual([
      row.mode === 'o' ? 'object' : 'array',
      undefined,
      row.object,
      row.array,
    ]);
    expect(readHeldSource(stored, state)).toStrictEqual(row.source);
    expect(root.find('/p')?.source).toStrictEqual(row.source);
  },
);
