import { vi } from 'vitest';

import * as reactions from '../../react/utils/injects/invokeInjectLayer';
import { operation as settle } from '../../operation/operation';
import * as solving from '../../solve/solve';
import type { SettlementInput } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import type { AppliedWrite, WriteStep } from '../../types/writeStep';
import * as firing from '../../operation/utils/writes/applyFiringWrites';
import * as applying from '../../operation/utils/writes/applyStepWrite';
import * as defaults from '../../operation/utils/checkpoint/keepDefaultMark';
import { readWorkingValue } from '../../operation/utils/writes/readWorkingValue';

/**
 * Observe what the engine actually applies without supplying any reference answers.
 * @param state - Independent engine state immediately before the operation
 * @param input - Same operation input supplied independently to the reference
 * @returns Outcome plus facts observed from genuine engine calls
 */
export function observeOperation(
  state: SettlementState,
  input: SettlementInput,
) {
  const incoming = new Set(state.baseline.fields.keys());
  const completed = new Set<number>();
  const invoked: number[] = [];
  let belowNull = false;
  let defaultCount = 0;
  const solve = solving.solve;
  const mark = defaults.keepDefaultMark;
  const executeLayer = reactions.invokeInjectLayer;
  const applyWrite = applying.applyStepWrite;
  const applyFiring = firing.applyFiringWrites;
  const mocks = [
    vi.spyOn(solving, 'solve').mockImplementation((input) => {
      const result = solve(input);
      if (result.kind === 'solved')
        for (const instance of result.view.fields.keys())
          completed.add(instance);
      return result;
    }),
    vi
      .spyOn(defaults, 'keepDefaultMark')
      .mockImplementation((memory, instance) => {
        defaultCount++;
        mark(memory, instance);
      }),
    vi
      .spyOn(reactions, 'invokeInjectLayer')
      .mockImplementation((firing, ...args) => {
        if (firing.length > 0) invoked.push(firing.length);
        return executeLayer(firing, ...args);
      }),
    vi.spyOn(applying, 'applyStepWrite').mockImplementation((step, ...args) => {
      const before = step.applied.slice();
      const result = applyWrite(step, ...args);
      if (args[0].origin.kind !== 'inject')
        belowNull ||= createdBelowNull(step, before);
      return result;
    }),
    vi
      .spyOn(firing, 'applyFiringWrites')
      .mockImplementation((step, ...args) => {
        const before = step.applied.slice();
        const result = applyFiring(step, ...args);
        if (!result) belowNull ||= createdBelowNull(step, before);
        return result;
      }),
  ];
  try {
    const outcome = settle(state, input);
    const transient = [...completed].some(
      (instance) =>
        !incoming.has(instance) && !state.baseline.fields.has(instance),
    );
    return { outcome, invoked, defaultCount, belowNull, transient };
  } finally {
    for (const mock of mocks) mock.mockRestore();
  }
}

/**
 * Check an effective write against the working ancestor readings before application.
 * @param step - Applied step whose suffix has just been accepted
 * @param before - Prefix of writes seen before this caller write or firing
 * @returns True if a newly accepted write crosses a previously null ancestor
 */
function createdBelowNull(step: WriteStep, before: AppliedWrite[]): boolean {
  const prior = { ...step, applied: before };
  return step.applied
    .slice(before.length)
    .some(({ path }) =>
      path.some(
        (_token, index) =>
          readWorkingValue(prior, path.slice(0, index)) === null,
      ),
    );
}
