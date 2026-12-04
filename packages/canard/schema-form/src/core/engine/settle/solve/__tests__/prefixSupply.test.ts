import { expect, it, vi } from 'vitest';

import { requireNode } from '../../../__tests__/scale-table/fixtures/scenarios/requireNode';
import { sourceEngine } from '../../../__tests__/scale-table/fixtures/sourceEngine';
import type { DerivedResult } from '../types/derivedResult';
import type { LayoutProjectionState } from '../types/projectionState';
import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
import { replayHeldComponent } from '../utils/graph/settleLayout/registers/replayHeldComponent';
import * as repairing from '../utils/projection/repairProjection';
import { makeSolveInput } from './makeSolveInput';

it('resolves deferred supply at the pinned canonical prefix', () => {
  const registers = new LayoutRegisters<number>();
  const earlier = {};
  const first = {};
  const latest = {};

  registers.setWithSupply('first', 2, 1);
  registers.pinSupply?.(first);
  registers.setWithSupply('later', 3, 2);
  registers.pinSupply?.(latest);

  expect(registers.get('later')).toBe(3);
  expect(registers.readDeferredSupply('first', earlier)).toBeUndefined();
  expect(registers.readDeferredSupply('first', first)).toBe(2);
  expect(registers.readDeferredSupply('later', first)).toBeUndefined();
  expect(registers.readDeferredSupply('later', latest)).toBe(3);
});

it('does not carry a deferred supply marker into a physical repair', () => {
  const source = new LayoutRegisters<number>();
  source.setWithSupply('first', 2, 1);
  const first = source.readCell('first');
  if (!first) throw new Error('Expected a supplied cell');

  const next = new LayoutRegisters<number>();
  next.reuse('first', first);
  next.setWithSupply('later', 3, 2);
  const root = {};
  next.pinSupply?.(root);

  expect(next.get('first')).toBe(2);
  expect(next.readDeferredSupply('first', root)).toBeUndefined();
  expect(next.readDeferredSupply('later', root)).toBe(3);
});

it('repairs a held scalar supply when the installation position changes', () => {
  const input = makeSolveInput(
    { type: 'number', controls: { derived: '2' } },
    2,
  );
  const result = settleEquations(input, false);
  const member = result.equations[0];
  const held = result.computed.get('root');
  if (member?.kind !== 'derived' || !held)
    throw new Error('Expected a completed scalar formula');
  const state: LayoutProjectionState = {
    input,
    expressions: new Map(),
    decisions: new LayoutRegisters<boolean | undefined>(),
    computed: new LayoutRegisters<DerivedResult>(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    tupleEvaluations: new Map(),
  };
  const replay = replayHeldComponent(
    state, [member], { value: held, hasStableScalars: true, supplyRevision: 1 },
    result.root, undefined, false, true, 2,
  );
  expect(replay?.defersSupply).toBe(false);
  expect(state.computed.get('root')).toBe(held);
});

it('leaves an unchanged scalar supplier out of the eager repair targets', () => {
  const root = sourceEngine.create({
    type: 'object',
    properties: {
      changing: { type: 'number' },
      stable: { type: 'number' },
      first: { type: 'number', controls: { derived: '../changing + 1' } },
      second: { type: 'number', controls: { derived: '../stable + 1' } },
    },
  }, { changing: 1, stable: 3, first: 2, second: 4 }, {});
  const repairProjection = repairing.repairProjection;
  const targets = new Set<string>();
  const spy = vi.spyOn(repairing, 'repairProjection').mockImplementation((state, before, change) => {
    for (const pointer of change.targets) targets.add(pointer);
    return repairProjection(state, before, change);
  });
  try {
    requireNode(root, '/changing').setValue(5);
    expect(requireNode(root, '/first').value).toBe(6);
    expect(requireNode(root, '/second').value).toBe(4);
    expect(targets.has('/first')).toBe(true);
    expect(targets.has('/second')).toBe(false);
  } finally {
    spy.mockRestore();
  }
});
