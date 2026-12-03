import { clone } from '@winglet/common-utils/object';

import { listFields } from '../../../../__tests__/step-reference/listFields';
import { createFailureTracker } from '../../../../__tests__/step-reference/settleInput/createFailureTracker';
import { locateFailure } from '../../../../__tests__/step-reference/settleInput/createFailureTracker/locateFailure';
import { solveOccurrenceLayout } from '../../../../__tests__/step-reference/settleInput/solveOccurrenceLayout';
import type {
  DeclarationFailure,
  Reading,
  Slot,
  State,
  Value,
} from '../../../../__tests__/step-reference/types';
import type { FirstSolveFacts } from './firstSolveFacts';

/**
 * Run the reference from the same source checkpoint under one compatible order.
 * @param state - Checkpoint after effective writes, before Solve
 * @param facts - Reference layout and operation inputs
 * @param previous - Previous readings bound by lifetime
 * @param reversed - Visit independent components in reverse reference order
 * @returns The final layout, remaining target callbacks and the native public report list
 */
export const runReferenceLayout = (
  state: State,
  facts: FirstSolveFacts,
  previous: Map<number, Reading>,
  reversed: boolean,
) => {
  const raw = clone(state.sources);
  const originalSlots = new Map(
    listFields(facts.template, state.sources).map(({ slot }) => [
      slot.id,
      slot,
    ]),
  );
  const supplied = new WeakMap<Slot, 'whole' | 'descendant'>();
  const callerSupplied = new WeakMap<Slot, Value>();
  for (const { slot } of listFields(facts.template, raw)) {
    const original = originalSlots.get(slot.id);
    if (original === undefined) continue;
    const mode = facts.supplied.get(original);
    if (mode !== undefined) supplied.set(slot, mode);
    if (facts.callerSupplied.has(original))
      callerSupplied.set(slot, clone(facts.callerSupplied.get(original)));
  }
  let nextInstance = state.nextInstance;
  const tracker = createFailureTracker((failure, target) =>
    locateFailure(listFields(facts.template, raw), failure, target),
  );
  const failures = new Map<string, DeclarationFailure>();
  const solution = solveOccurrenceLayout(
    facts.template,
    raw,
    {
      previous,
      context: state.context,
      keys: state.memory.keys,
      whole: facts.whole,
      loadInitial: facts.loadInitial,
      automatic: state.disableAutomaticWrites ? 'off' : 'on',
      shuffle: (elements) =>
        reversed ? [...elements].reverse() : [...elements],
      recordFailure: (failure, target) => {
        tracker.recordFailure(failure, target);
        const key = JSON.stringify([
          failure.instance,
          failure.schemaPath,
          target,
        ]);
        failures.delete(key);
        failures.set(key, { ...failure, target });
      },
      clearFailure: (instance, schemaPath, target) => {
        tracker.clearFailure(instance, schemaPath, target);
        failures.delete(JSON.stringify([instance, schemaPath, target]));
      },
    },
    () => nextInstance++,
    new Map(facts.lineage),
    new Map(facts.counts),
    supplied,
    new WeakMap(),
    callerSupplied,
  );
  return {
    solution,
    after: listFields(facts.template, raw),
    failures: [...failures.values()],
    reports: tracker.reports().failures ?? [],
  };
};
