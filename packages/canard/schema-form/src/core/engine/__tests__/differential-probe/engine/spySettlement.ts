import { vi } from 'vitest';

import * as injection from '../../../settle/react/utils/injects/invokeInject';
import * as derivation from '../../../settle/solve/utils/derived/evaluateDerived';
import * as selection from '../../../settle/solve/utils/selection/evaluateCondition';

/**
 * Count declarations invoked in a settlement and the paths of its handler calls.
 * @returns Operation-local counters with explicit resets and spy cleanup.
 */
export function spySettlement() {
  const evaluations = new Map<string, number>();
  const handlers = new Map<string, number>();
  const record = (name: string) => {
    evaluations.set(name, (evaluations.get(name) ?? 0) + 1);
  };

  const evaluateCondition = selection.evaluateCondition;
  const evaluateDerived = derivation.evaluateDerived;
  const invokeInject = injection.invokeInject;
  const condition = vi
    .spyOn(selection, 'evaluateCondition')
    .mockImplementation((...args) => {
      const result = evaluateCondition(...args);
      const [, occurrence, , , requireProof] = args;
      if (result !== undefined && !requireProof) record(occurrence.gate.schemaPath);
      return result;
    });
  const derived = vi
    .spyOn(derivation, 'evaluateDerived')
    .mockImplementation((state, rule, root) => {
      const result = evaluateDerived(state, rule, root);
      if (result?.evaluation) record(rule.expression.schemaPath);
      return result;
    });
  const inject = vi
    .spyOn(injection, 'invokeInject')
    .mockImplementation((attachment, value, view) => {
      const path = attachment.context.dataPath;
      record(attachment.rule.schemaPath);
      handlers.set(path, (handlers.get(path) ?? 0) + 1);
      return invokeInject(attachment, value, view);
    });

  return {
    begin() {
      evaluations.clear();
      handlers.clear();
    },
    read() {
      return {
        evaluations: Object.fromEntries(evaluations),
        handlers: Object.fromEntries(handlers),
      };
    },
    restore() {
      condition.mockRestore();
      derived.mockRestore();
      inject.mockRestore();
    },
  };
}
