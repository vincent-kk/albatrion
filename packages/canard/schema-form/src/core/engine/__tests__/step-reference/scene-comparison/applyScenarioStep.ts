import { isArray } from '@winglet/common-utils/filter';

import type { FormScenarioStep } from '@aileron/schema-form-scenarios';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { step } from '../step';
import type { Result, Schema, Switches, Value } from '../types';

/**
 * Apply an authored scenario step at the model's public boundary.
 * @param schema - Authored schema used for every operation of the mount.
 * @param previous - Completed reference result before the action.
 * @param action - Operation from the shared scenario's data.
 * @param initialValue - Caller-supplied form data used by a public reset.
 * @param switches - Model interpretation options, including the condition provider.
 * @returns The completed reference result for the action.
 */
export function applyScenarioStep(
  schema: Schema,
  previous: Result,
  action: FormScenarioStep,
  initialValue: Value,
  switches: Switches,
): Result {
  const { state } = previous;
  switch (action.action) {
    case 'batch':
      return action.steps.reduce(
        (current, member) =>
          applyScenarioStep(schema, current, member, initialValue, switches),
        previous,
      );
    case 'submit':
      throw new OutsideReferenceError('submit: validation and delivery');
    case 'reset':
      return step(
        schema,
        state,
        {
          kind: 'load',
          value: initialValue,
          automatic: action.automaticWrites === 'disabled' ? 'off' : undefined,
        },
        switches,
      );
    case 'resetSubtree':
      return step(
        schema,
        state,
        { kind: 'reset', path: action.path },
        switches,
      );
    case 'setValue':
      return step(
        schema,
        state,
        { path: action.path, value: action.value },
        switches,
      );
    case 'clear': {
      const node = previous.readings.get(action.path);
      return step(
        schema,
        state,
        {
          path: action.path,
          value: node?.types.includes('array') ? [] : undefined,
        },
        switches,
      );
    }
    case 'push':
      return step(
        schema,
        state,
        { kind: 'push', path: action.path, value: action.value },
        switches,
      );
    case 'pop': {
      const array = previous.readings.get(action.path)?.keptSource;
      if (!isArray(array))
        throw new OutsideReferenceError('pop: no array source');
      return step(
        schema,
        state,
        { kind: 'remove', path: action.path, index: array.length - 1 },
        switches,
      );
    }
    case 'remove':
      return step(
        schema,
        state,
        { kind: 'remove', path: action.path, index: action.index },
        switches,
      );
    case 'update': {
      const path = append(action.path, String(action.index));
      if (!previous.readings.get(path)?.isLive)
        throw new OutsideReferenceError('update: no live array position');
      return step(schema, state, { path, value: action.value }, switches);
    }
  }
}
