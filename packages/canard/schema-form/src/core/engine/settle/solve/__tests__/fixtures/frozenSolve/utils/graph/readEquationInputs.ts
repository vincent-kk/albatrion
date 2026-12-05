// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import { readOutput } from '../../../../../../utils/readings/readOutput';
import type { Equation } from '../../../../../types/equation';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { projectionObservation } from '../../../generalProjection/projectionObservation';
import { findProjectedField } from '../projection/findProjectedField';
import { readConditionInput } from '../selection/readConditionInput';

/**
 * Snapshot the inputs that consume one changed-evaluation allowance.
 * @param state - Fixed form context and current registers
 * @param equation - Bound gate or formula in a loop
 * @param root - Publication seen by this evaluation
 * @returns Ordered inputs; derived inputs include selection and the held source
 */
export const readEquationInputs = (
  state: ProjectionState,
  equation: Equation,
  root: ProjectedField,
): readonly unknown[] => {
  projectionObservation.read?.('loop: ' + equation.rule.key, root);
  const inputs = equation.rule.reads.map((path) =>
    readPointerSegment(path, 0) === PointerOperator.Context
      ? state.input.context
      : equation.kind === 'gate'
        ? readConditionInput(state.input, root, equation.rule, path)
        : readOutput(root.output, path),
  );
  if (equation.kind === 'gate') return inputs;
  const { rule } = equation;
  const field = findProjectedField(root, rule.pointer);
  const selected =
    field?.source.slot === rule.source.slot &&
    field.derivedChoice?.schemaPath === rule.expression.schemaPath;
  return field
    ? [selected, field.held, inputs, field.strategy]
    : [selected, undefined, inputs];
};
