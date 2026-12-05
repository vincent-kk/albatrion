import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import type { FieldNode } from '@/schema-form/core/surface';

import type { FieldReading } from '../../types/solvedState';
import { SettlementRecord } from '../../utils/modelState/SettlementRecord';
import { settleEquations } from '../utils/graph/settleEquations';
import { CheckpointReadings } from '../utils/view/CheckpointReadings';
import { layoutDrafts } from '../utils/view/layoutDrafts';
import { sameCheckpointSource } from '../utils/projection/candidate/sources/sameCheckpointSource';
import { readCheckpointBindings } from '../utils/projection/candidate/rows/readCheckpointBindings';
import { expandDeclarationBinding } from '../utils/selection/declarationBinding';
import { makeSolveInput } from './makeSolveInput';

/**
 * Observe the reading a consumer can keep after the mount advances.
 * @param root - Mounted public form
 * @param pointer - Canonical pointer of the live field
 * @returns Canonical reading in the installed checkpoint
 */
function readMountedField(root: FieldNode, pointer: string): FieldReading {
  const record = readFieldNodeRuntime(root).settlementState;
  if (!(record instanceof SettlementRecord)) throw new Error('Expected installed settlement');
  for (const reading of record.state.baseline.fields.values())
    if (reading.context.dataPath === pointer) return reading;
  throw new Error(`Missing installed reading at ${pointer}`);
}

it('keeps an escaped compound reading and its context pinned across a later write', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        host: {
          type: 'object',
          properties: {
            payload: { type: 'array', items: { type: 'number' } },
          },
        },
      },
    },
    defaultValue: { x: 1, host: { payload: [5, 6] } },
  });
  const first = readMountedField(root, '/host/payload');
  const { value, context } = first;
  const { parentValue, rootValue } = context;
  expect(value).toEqual([5, 6]);
  expect(readMountedField(root, '/host/payload')).toBe(first);
  root.find('/x')?.setValue(2);
  const next = readMountedField(root, '/host/payload');
  expect(next.context.rootValue).toMatchObject({ x: 2 });
  expect(first.context).toBe(context);
  expect(first.value).toBe(value);
  expect(first.context.parentValue).toBe(parentValue);
  expect(first.context.rootValue).toBe(rootValue);
  expect(rootValue).toMatchObject({ x: 1, host: { payload: [5, 6] } });
});

it('expands an occurrence row into the same ordered bindings and gate frames as eager projection', () => {
  const input = makeSolveInput({
    type: 'object',
    properties: {
      container: {
        type: 'object',
        properties: {
          score: { type: 'number', controls: { active: '../../on' } },
        },
      },
      on: { type: 'boolean' },
    },
  }, { on: true, container: { score: 5 } });
  const result = settleEquations(input, false);
  const { root } = result;
  const checkpoint = layoutDrafts.get(result)?.rows;
  const child = root.children.find(({ pointer }) => pointer === '/container')
    ?.children.find(({ pointer }) => pointer === '/container/score');
  if (!child || !checkpoint) throw new Error('Expected candidate and selected child');
  const version = checkpoint.finish();
  const address = version.slots.get(child.source.slot);
  const row = address === undefined ? undefined : version.rows.read(address);
  if (!row) throw new Error('Expected backed occurrence row');
  expect(row.bindings).toBeUndefined();
  expect(readCheckpointBindings(row).map(expandDeclarationBinding)).toEqual(child.declarations);
});

it('keeps an unreached row by identity across a write to another typed slot', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { edited: { type: 'number' }, '0': { type: 'number' } },
    },
    defaultValue: { edited: 2, '0': 6 },
  });
  const record = readFieldNodeRuntime(root).settlementState;
  if (!(record instanceof SettlementRecord)) throw new Error('Expected installed settlement');
  const before = record.state.baseline.fields;
  const reading = readMountedField(root, '/0');
  if (!(before instanceof CheckpointReadings) || reading.slot === undefined)
    throw new Error('Expected checkpoint reading');
  const beforePages = before.checkpoint;
  const address = beforePages.slots.get(reading.slot);
  if (address === undefined) throw new Error('Missing named occurrence');
  root.find('/edited')?.setValue(8);
  const after = record.state.baseline.fields;
  if (!(after instanceof CheckpointReadings)) throw new Error('Expected checkpoint reading');
  expect(after.checkpoint.rows.read(address)).toBe(beforePages.rows.read(address));
  expect(after.get(reading.instance)?.context.rootValue).toEqual({ edited: 8, '0': 6 });
  expect(reading.context.rootValue).toEqual({ edited: 2, '0': 6 });
});

it('rejects a changed consumed value when attaching an installed source to its row', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { score: { type: 'number' } } },
    defaultValue: { score: 6 },
  });
  const record = readFieldNodeRuntime(root).settlementState;
  if (!(record instanceof SettlementRecord)) throw new Error('Expected installed settlement');
  const fields = record.state.baseline.fields;
  const reading = readMountedField(root, '/score');
  if (!(fields instanceof CheckpointReadings) || reading.slot === undefined)
    throw new Error('Expected checkpoint reading');
  const { slots, rows } = fields.checkpoint;
  const address = slots.get(reading.slot);
  const row = address === undefined ? undefined : rows.read(address);
  if (row?.source?.storage !== 'whole') throw new Error('Missing installed scalar source');
  expect(row.source).toBe(record.state.sources.get(reading.slot));
  expect(sameCheckpointSource(row, { ...row.source })).toBe(true);
  expect(sameCheckpointSource(row, { ...row.source, value: 9 })).toBe(false);
});

it('keeps the ordered child range when a whole write changes compatible source content', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { score: { type: 'number' } } },
    defaultValue: { score: 4, extra: 'before' },
  });
  const record = readFieldNodeRuntime(root).settlementState;
  if (!(record instanceof SettlementRecord)) throw new Error('Expected installed settlement');
  const before = record.state.baseline.fields;
  if (!(before instanceof CheckpointReadings)) throw new Error('Expected checkpoint reading');
  const previous = before.checkpoint;
  const address = previous.slots.get('');
  const range = address === undefined ? undefined : previous.rows.read(address)?.group;
  if (address === undefined || !range) throw new Error('Expected grouped root occurrence');

  root.setValue({ score: 6, extra: 'after' });

  const after = record.state.baseline.fields;
  if (!(after instanceof CheckpointReadings)) throw new Error('Expected checkpoint reading');
  expect(root.outputValue).toEqual({ score: 6, extra: 'after' });
  expect(after.checkpoint.rows.read(address)?.group).toBe(range);
});
