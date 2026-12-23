import { expect } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { applyAction } from '../../../../../__tests__/differential-probe/engine/applyAction';
import type { step } from '../../../../../__tests__/step-reference/step';
import { restateVacantItems } from '../../../../../__tests__/fixtures/restateVacantItems';
import type { Operation, State } from '../../../../../__tests__/step-reference/types';
import { buildFieldNodeTree } from '../../../../../../surface/utils/binding/buildFieldNodeTree';
import { createTestValidator } from '../../../../../../__tests__/fixtures/createTestValidator';

/**
 * Compare the reference endpoint against the native root dispatched through the same history.
 * @param reference - Independent reference interpreter, loaded before Vitest wraps it.
 * @returns A reference step with a separate public-output witness.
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
    expect(root.outputValue).toStrictEqual(restateVacantItems(result.readings).get('')?.output);
    histories.set(result.state, next);
    return result;
  };
}

/** Apply a reference operation through the public binding. */
function advance(root: FieldNode, input: Operation): void {
  if ('kind' in input && input.kind === 'batch') {
    root.batch(() => {
      for (const write of input.writes) applyAction(root, write);
    });
  } else applyAction(root, input);
}
