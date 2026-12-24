import { isPlainObject } from '@winglet/common-utils/filter';
import { expect } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { applyAction } from '../../../../../__tests__/differential-probe/engine/applyAction';
import type { step } from '../../../../../__tests__/step-reference/step';
import { restateTypeConflicts } from '../../../../../__tests__/fixtures/restateTypeConflicts';
import { restateVacantItems } from '../../../../../__tests__/fixtures/restateVacantItems';
import { startWaveHistory } from '../../../../../__tests__/fixtures/startWaveHistory';
import type { Operation, Schema, State } from '../../../../../__tests__/step-reference/types';
import { buildFieldNodeTree } from '../../../../../../surface/utils/binding/buildFieldNodeTree';
import { createTestValidator } from '../../../../../../__tests__/fixtures/createTestValidator';

/**
 * Dispatch the history of a step-reference case through the native root too, and compare its output with that
 * reference, or with the decided result where a decision changed it.
 * @param reference - The step reference the case itself asserts on, loaded before Vitest wraps it.
 * @returns A step of that reference which also checks the engine.
 */
export function compareStep(reference: typeof step): typeof step {
  const histories = new WeakMap<State, readonly Operation[]>();
  return (schema, before, operation, switches, seed, trace) => {
    const result = reference(schema, before, operation, switches, seed, trace);
    const previous = before ? histories.get(before) : [];
    const first = previous?.[0] ?? operation;
    if (!previous || !('kind' in first) || first.kind !== 'load')
      throw new Error('Settlement observation unavailable: reference state without its load history');
    const next = [...previous, operation];
    const root = buildFieldNodeTree({
      jsonSchema: schema,
      defaultValue: first.value,
      context: first.context,
      validator: switches?.conditionProvider ? createTestValidator() : undefined,
      errorReporter: { hasConsumer: () => true, report: () => undefined },
    });
    mountFieldNode(root, undefined, { deferValidation: true });
    for (const input of next.slice(1)) advance(root, input);
    expect(root.outputValue).toStrictEqual(
      readExpectedOutput(schema, next, result),
    );
    histories.set(result.state, next);
    return result;
  };
}

/**
 * The cases whose subject a decision changed: a field that changes its type keeps its source, and a key that only an
 * unapplied fragment declares is an undeclared key. The wave reference judges them.
 */
const JUDGED_BY_WAVES = [
  'starts each selected item type with its own source',
  "discards the source at '/v/0' when its owner type changes",
  "discards the source at '/v/x' when its owner type changes",
  'admits a nested array at the address of a replaced object',
  'keeps a numeric object key distinct from an enclosing array position during selection',
];
/** Changed outputs outside the wave reference, by case and history length: it has no reset of a subtree. */
const DECIDED_OUTPUTS: Readonly<Record<string, Readonly<Record<number, unknown>>>> = {
  // NaN is no value and selects no branch, so both branch names are undeclared keys.
  'selects a discriminator from the accepted finite number': {
    1: { nan: 'shown', finite: 'hidden' },
  },
  // The items keep the reset source when their type changes back.
  'forgets inactive item sources inside a reset subtree': {
    3: { numeric: true, list: [7, 8] },
  },
  // A formula that applies again to a field with a value only records what it reads.
  'detaches a formula when a later declaration supplies an undefined derived control':
    { 4: { off: false, from: 'after', value: 'before' } },
};
/** Read the output a case expects: the decided one, or what the step reference gives. */
function readExpectedOutput(
  schema: Schema,
  history: readonly Operation[],
  result: ReturnType<typeof step>,
): unknown {
  const name = expect.getState().currentTestName ?? '';
  const decided = DECIDED_OUTPUTS[name]?.[history.length];
  if (decided && !isFiniteSelection(history[0]!)) return decided;
  if (!JUDGED_BY_WAVES.includes(name))
    return restateVacantItems(restateTypeConflicts(result.readings)).get('')?.output;
  const waves = startWaveHistory(schema, history[0]!);
  history.slice(1).forEach(waves.submit);
  return waves.output();
}

/** Apply a reference operation through the public binding. */
function advance(root: FieldNode, input: Operation): void {
  if ('kind' in input && input.kind === 'batch') {
    root.batch(() => {
      for (const write of input.writes) applyAction(root, write);
    });
  } else applyAction(root, input);
}
/** Tell whether a load brings a discriminator the step reference reads as the product does. */
const isFiniteSelection = (load: Operation): boolean =>
  'value' in load && isPlainObject(load.value) && Number.isFinite(load.value.kind);
