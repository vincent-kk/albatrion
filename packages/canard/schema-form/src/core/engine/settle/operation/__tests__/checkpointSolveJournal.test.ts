import { expect, it, vi } from 'vitest';

import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import * as solving from '../../solve';
import type { DerivedKey } from '../../types/fieldMemory';
import { StoreOverlay } from '../../utils/sources/StoreOverlay';
import { operation } from '../operation';
import * as preparing from '../utils/inputs/prepareOperation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('carries key changes to the next solve and records context and mode changes', () => {
  const state = createSettlementState(
    blueprint({
      type: 'object',
      properties: {
        seed: { type: 'number' },
        derived: { type: 'number', controls: { derived: '../seed + 1' } },
        fill: { type: 'number', default: 4 },
      },
    }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  const snapshots: {
    keys: [number, DerivedKey | undefined][];
    isContextChanged?: boolean;
    isModeChanged?: boolean;
  }[] = [];
  const solve = solving.solve;
  const observe = vi.spyOn(solving, 'solve').mockImplementation((input) => {
    const journal = input.canonicalBindings;
    snapshots.push({
      keys: [...(journal?.keyEdits ?? [])],
      isContextChanged: journal?.isContextChanged,
      isModeChanged: journal?.isModeChanged,
    });
    return solve(input);
  });
  try {
    operation(state, operationInput({ kind: 'load', value: { seed: 2 } }));
    const derived = [...state.baseline.fields.values()].find(
      ({ path }) => path[0] === 'derived',
    );
    if (!derived) throw new Error('Expected the derived lifetime');
    expect(snapshots[0].keys).toEqual([]);
    expect(snapshots[1].keys).toEqual([
      [derived.instance, state.memory.get(derived.instance)?.derivedKey],
    ]);
    operation(state, {
      kind: 'context',
      context: { enabled: true },
      option: WriteOption.DisableAutomaticWrites,
    });
    expect(snapshots.at(-1)).toMatchObject({
      isContextChanged: true,
      isModeChanged: true,
    });
    operation(state, {
      kind: 'context',
      context: { enabled: false },
      option: WriteOption.DisableAutomaticWrites,
    });
    expect(snapshots.at(-1)).toMatchObject({
      isContextChanged: true,
      isModeChanged: false,
    });
  } finally {
    observe.mockRestore();
  }
});

it('hands the first Solve the caller overlay edits without copying them', () => {
  const state = createSettlementState(blueprint({ type: 'number' }), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const untouched = new StoreOverlay(new Map<string, number>());
  const untouchedPeer = new StoreOverlay(new Map<string, number>());
  expect(untouched.edits).toBe(untouchedPeer.edits);
  untouched.set('slot', undefined);
  expect(untouched.edits).not.toBe(untouchedPeer.edits);

  const plan = vi.spyOn(preparing, 'prepareOperation');
  const solve = vi.spyOn(solving, 'solve');
  try {
    operation(state, operationInput({ kind: 'load', value: 2 }));
    const edits = plan.mock.results[0].value.sources.edits;
    expect(edits.size).toBeGreaterThan(0);
    expect(solve.mock.calls[0][0].canonicalBindings?.edits).toBe(edits);
  } finally {
    solve.mockRestore();
    plan.mockRestore();
  }
});
