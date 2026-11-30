import { afterEach, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as rules from '../utils/commit/commitDeriveRules';
import * as exitRules from '../utils/commit/commitExitPolicyValues';
import * as trace from '../utils/commit/finalizeDeriveTrace';
import * as derive from '../utils/derivation/runDeriveRounds';
import * as alignment from '../utils/loadValues/alignArraySnapshotSlots';
import * as exits from '../utils/transition/finalizeExits';
import * as transition from '../utils/transition/transitionSettlement';
import { writeFieldNode } from '../utils/write/writeFieldNode';

afterEach(() => vi.restoreAllMocks());

it('does not enter any empty phase on first or later singleton writes', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      value: { type: 'string' },
      sibling: { type: 'number', default: 3 },
    },
  });
  loadFieldNodeAtMount(root, { value: 'before' }, WriteOption.Overwrite);
  const spies = [
    vi.spyOn(derive, 'runDeriveRounds'),
    vi.spyOn(transition, 'transitionSettlement'),
    vi.spyOn(exits, 'finalizeExits'),
    vi.spyOn(rules, 'commitDeriveRules'),
    vi.spyOn(exitRules, 'commitExitPolicyValues'),
    vi.spyOn(trace, 'finalizeDeriveTrace'),
    vi.spyOn(alignment, 'alignArraySnapshotSlots'),
  ];
  for (const value of ['first', 'later']) {
    writeFieldNode(
      root.__childrenByName__!.value,
      value,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ value, sibling: 3 });
    expect(spies.map((spy) => spy.mock.calls.length)).toEqual([
      0, 0, 0, 0, 0, 0, 0,
    ]);
  }
});

it('keeps appearance fills and array finalization when their inputs exist', () => {
  const { root } = createTestTree({
    type: 'array',
    items: {
      type: 'object',
      properties: { value: { type: 'string', default: 'filled' } },
    },
  });
  const fill = vi.spyOn(transition, 'transitionSettlement');
  const exit = vi.spyOn(exits, 'finalizeExits');
  const align = vi.spyOn(alignment, 'alignArraySnapshotSlots');
  const run = vi.spyOn(derive, 'runDeriveRounds');
  writeFieldNode(
    root,
    [{}],
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  expect(root.__outputValue__).toEqual([{ value: 'filled' }]);
  expect(fill).toHaveBeenCalledTimes(1);
  expect(exit).toHaveBeenCalledTimes(1);
  expect(align).toHaveBeenCalledTimes(1);
  const departed = root.children![0];
  writeFieldNode(
    root,
    [],
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  expect(root.__outputValue__).toEqual([]);
  expect(departed.isDetached).toBe(true);
  expect(exit).toHaveBeenCalledTimes(2);
  expect(align).toHaveBeenCalledTimes(2);
  expect(run).not.toHaveBeenCalled();
});

it('does not skip gates, rule evaluation or rule commits with actual work', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      source: { type: 'number' },
      target: { type: 'number', controls: { derived: '../source + 1' } },
      gated: {
        type: 'string',
        default: 'filled',
        controls: {
          active: '../source > 0',
          unsetOnInactive: '../source === 0',
        },
      },
    },
  });
  loadFieldNodeAtMount(root, { source: 1 }, WriteOption.Overwrite);
  const run = vi.spyOn(derive, 'runDeriveRounds');
  const commit = vi.spyOn(rules, 'commitDeriveRules');
  const policy = vi.spyOn(exitRules, 'commitExitPolicyValues');
  const exit = vi.spyOn(exits, 'finalizeExits');
  writeFieldNode(
    root.__childrenByName__!['source'],
    0,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__outputValue__).toEqual({ source: 0, target: 1 });
  expect(run).toHaveBeenCalledTimes(1);
  expect(run.mock.calls[0][0].deriveRounds).toBe(1);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(policy).toHaveBeenCalledTimes(1);
  expect(exit).toHaveBeenCalledTimes(1);
});
