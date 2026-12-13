// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray } from '@winglet/common-utils/filter';

import { sameModelValue } from '../../../../../../utils/readings/sameModelValue';
import type { TupleElement } from '../../../../../types/boundDeclaration';
import type { BoundDerived } from '../../../../../types/boundDerived';
import type { ProjectionState } from '../../../../../types/projectionState';

/**
 * Read one member's value from its virtual group's `derived`, evaluating the expression once
 * per Solve for the same inputs, however many members take an element of its result.
 * @param state - Solve-local registers holding the group's latest evaluation
 * @param rule - The member's binding of the group's formula, read from the group's address
 * @param element - The member's position and the group's member count
 * @param inputs - Published values of the rule's arguments
 * @returns Element `index` of the group's tuple
 * @throws The expression's own cause, or a `TypeError` when the result is not an array of `length` entries; both fail like a throwing formula
 */
export const evaluateTupleElement = (
  state: ProjectionState,
  rule: BoundDerived,
  { groupPointer, index, length }: TupleElement,
  inputs: readonly unknown[],
): unknown => {
  const key = JSON.stringify([groupPointer, rule.expression.schemaPath]);
  let evaluation = state.tupleEvaluations.get(key);
  if (!evaluation || !sameModelValue(evaluation.inputs, inputs)) {
    try {
      evaluation = {
        inputs,
        result: rule.expression.evaluate([...inputs]),
        didThrow: false,
      };
    } catch (cause) {
      evaluation = { inputs, result: cause, didThrow: true };
    }
    state.tupleEvaluations.set(key, evaluation);
  }
  if (evaluation.didThrow) throw evaluation.result;
  const tuple = evaluation.result;
  if (!isArray(tuple) || tuple.length !== length)
    throw new TypeError(
      `A virtual group derived must return an array of ${length} entries`,
    );
  return tuple[index];
};
