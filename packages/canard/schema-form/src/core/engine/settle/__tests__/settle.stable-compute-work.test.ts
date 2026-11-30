import { afterEach, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as selections from '../utils/compute/childSelection/selectChildren';
import { computeNode } from '../utils/compute/computeNode';
import { registerRecalculation } from '../utils/dependencies/registerRecalculation';
import { markWrite } from '../utils/input/markWrite';
import { getSettlementScratch } from '../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../utils/scratch/releaseSettlementScratch';
import { createSettlementContext } from '../utils/settlement/createSettlementContext';
import { finishSettlement } from '../utils/settlement/finishSettlement';
import { writeFieldNode } from '../utils/write/writeFieldNode';

afterEach(() => vi.restoreAllMocks());

it('keeps dirty work and child post-order without per-node shape or appearance membership checks', () => {
  const { root, visits } = createTestTree({
    type: 'object',
    properties: {
      value: { type: 'string' },
      sibling: { type: 'number', default: 3 },
    },
  });
  loadFieldNodeAtMount(root, { value: 'before' }, WriteOption.Overwrite);
  const leaf = root.__childrenByName__!.value;
  for (let index = 0; index < 2; index++) {
    const value = index === 0 ? 'first' : 'later';
    const scratch = getSettlementScratch(root.runtime);
    const context = createSettlementContext(
      leaf,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
      scratch,
    );
    markWrite(leaf, value, context);
    registerRecalculation(context);
    const shape = vi.spyOn(context.shapeDirtyPaths, 'has');
    const entered = vi.spyOn(context.enteredNodes, 'has');
    visits.length = 0;
    computeNode(root, context);
    expect(shape).not.toHaveBeenCalled();
    expect(entered).not.toHaveBeenCalled();
    expect(visits).toEqual(['/value', '']);
    expect([...context.stateDirtyNodes]).toEqual([root, leaf]);
    expect(context.dirtyPaths.size).toBe(0);
    expect(root.__outputValue__).toEqual({ value, sibling: 3 });
    shape.mockRestore();
    entered.mockRestore();
    finishSettlement(context, scratch);
    releaseSettlementScratch(scratch);
    expect(root.runtime.commitNumber).toBe(index + 2);
  }
});

it('retains child selection and fills for a branchless shape change', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            value: { type: 'string', default: 'filled' },
          },
        },
      },
    },
  });
  loadFieldNodeAtMount(root, { rows: [] }, WriteOption.Overwrite);
  const select = vi.spyOn(selections, 'selectChildren');
  writeFieldNode(
    root.__childrenByName__!.rows,
    [{}],
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  expect(select.mock.calls.length).toBeGreaterThan(0);
  expect(root.__outputValue__).toEqual({ rows: [{ value: 'filled' }] });
});

it('retains gate visits, appearance fills and exit when a declaration changes', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      gated: {
        type: 'string',
        default: 'filled',
        controls: { active: '../flag' },
      },
    },
  });
  loadFieldNodeAtMount(root, { flag: false }, WriteOption.Overwrite);
  const select = vi.spyOn(selections, 'selectChildren');
  writeFieldNode(
    root.__childrenByName__!.flag,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(select.mock.calls.length).toBeGreaterThan(0);
  expect(root.__outputValue__).toEqual({ flag: true, gated: 'filled' });
  const gated = root.__childrenByName__!.gated;
  writeFieldNode(
    root.__childrenByName__!.flag,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(gated.isDetached).toBe(true);
  expect(root.__outputValue__).toEqual({ flag: false });
});
