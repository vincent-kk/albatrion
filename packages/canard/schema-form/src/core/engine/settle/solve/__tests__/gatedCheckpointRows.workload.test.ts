import { expect, it, vi } from 'vitest';

import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';

import { createEngine } from '../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../__tests__/differential-probe/types';
import { SettlementRecord } from '../../utils/modelState/SettlementRecord';
import { readHandlerContext } from '../../utils/readings/readHandlerContext';
import { PageEditor } from '../utils/checkpoint/PageEditor';
import { CheckpointRow } from '../utils/projection/candidate/rows/CheckpointRow';

/**
 * Count row writes from a fixed set of operations after mounting a gated fixture.
 * @param width - Number of gated siblings whose consumed facts stay unchanged
 * @returns One write count per operation after the fixture mounts
 */
function countRowWrites(width: number): number[] {
  const siblings = Array.from({ length: width }, (_, index) => 'v' + index);
  const form: ProbeForm = {
    name: 'unchanged gate holders beside fixed-reach edits',
    schema: {
      type: 'object',
      properties: {
        leaf: { type: 'number' },
        on: { type: 'boolean' },
        unrelated: { type: 'number' },
        leafReader: { type: 'number', controls: { active: '../leaf > 0' } },
        contextReader: { type: 'number', controls: { active: '@.show' } },
        ...Object.fromEntries(siblings.map((name) =>
          [name, { type: 'number', controls: { active: '../on' } }],
        )),
      },
    },
    context: { show: false },
    data: {
      leaf: 0, on: true, unrelated: 0, leafReader: 7, contextReader: 3,
      ...Object.fromEntries(siblings.map((name) => [name, 1])),
    },
  };
  const engine = createEngine(form);
  const { root } = engine;
  runBoundary(engine, { kind: 'load', value: form.data }, true, undefined);
  const firstSibling = root.find('/v0');
  const settlement = readFieldNodeRuntime(root).settlementState;
  if (!(settlement instanceof SettlementRecord)) throw new Error('Expected installed settlement');
  const readSibling = () =>
    [...settlement.state.baseline.fields.values()].find(({ context }) => context.dataPath === '/v0');
  const first = readSibling();
  if (!first) throw new Error('Expected the published sibling');
  const firstBaseline = settlement.state.baseline;
  const firstOutput = root.outputValue;
  const writes = vi.spyOn(PageEditor.prototype, 'write');
  try {
    return ([
      { path: '/leaf', value: 1 },
      { kind: 'context', value: { show: true } },
      { path: '/unrelated', value: 1 },
      { path: '/unrelated', value: 1 },
    ] as const).map((operation, ordinal) => {
      writes.mockClear();
      const { reportMembers } = runBoundary(engine, operation, false, root.outputValue);
      expect(reportMembers).toEqual([[]]);
      expect(root.find('/v0')).toBe(firstSibling);
      expect(root.find('/v0')?.value).toBe(1);
      expect(root.outputValue).toMatchObject(ordinal === 0
        ? { leafReader: 7 } : ordinal === 1 ? { contextReader: 3 } : { unrelated: 1 });
      const sibling = readSibling();
      if (!sibling) throw new Error('Expected the published sibling');
      const context = readHandlerContext(settlement.state.baseline, sibling.instance);
      expect(context.rootValue).toBe(root.outputValue);
      expect(context.parentValue).toBe(root.outputValue);
      expect({ ...context }).toMatchObject({
        dataPath: '/v0',
        schemaPath: '#/properties/v0',
        jsonSchema: expect.any(Object),
        parentValue: root.outputValue,
        parentJSONSchema: expect.any(Object),
        context: { show: ordinal > 0 },
        rootValue: root.outputValue,
        rootJSONSchema: expect.any(Object),
      });
      expect(readHandlerContext(firstBaseline, first.instance).rootValue).toBe(firstOutput);
      return writes.mock.calls.filter(([, value]) => value instanceof CheckpointRow).length;
    });
  } finally {
    writes.mockRestore();
  }
}

it('writes the same number of rows when unrelated gated siblings are added', () => {
  const narrow = countRowWrites(16);
  for (const count of narrow.slice(0, 3)) expect(count).toBeGreaterThan(0);
  expect(narrow[3]).toBe(0);
  expect(countRowWrites(64)).toEqual(narrow);
});
