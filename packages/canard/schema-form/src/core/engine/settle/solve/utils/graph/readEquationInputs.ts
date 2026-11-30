import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ModelData } from '../../../types/modelData';
import { readOutput } from '../../../utils/operation/readOutput';
import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { readConditionInput } from '../selection/readConditionInput';
import { readSelectedControl } from '../selection/readSelectedControl';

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
): readonly ModelData[] => {
  const inputs = equation.rule.reads.map((path) =>
    readPointerSegment(path, 0) === PointerOperator.Context
      ? state.input.context
      : equation.kind === 'gate'
        ? readConditionInput(root, equation.rule, path, state.input)
        : readOutput(root.output, path),
  );
  if (equation.kind === 'gate') return inputs;
  const { rule } = equation;
  const field = findProjectedField(root, rule.pointer);
  const selected =
    field?.source.slot === rule.source.slot &&
    readSelectedControl(field.selected, 'derived')?.schemaPath ===
      rule.expression.schemaPath;
  return [selected, field?.held, inputs];
};
