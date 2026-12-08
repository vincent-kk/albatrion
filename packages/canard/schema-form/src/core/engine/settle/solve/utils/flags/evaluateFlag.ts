import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { GateCell, GateProof } from '../../types/checkpointRegister';
import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { readProjectionOutput } from '../projection/readProjectionOutput';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { agreesWithHeldEvidence } from '../selection/agreesWithHeldEvidence';
import type { ConditionOutcome } from '../selection/evaluateCondition';
import { readSelectingDeclaration } from './evaluateFlag/readSelectingDeclaration';

/** Flag register outcome of one evaluation where a target selects the flag. */
export interface FlagOutcome extends ConditionOutcome {
  /** A flag reads its arguments by value, never a reference the next cursor allocates. */
  readonly hasFreshInputs?: never;
  /** Contribution of the first target that selects the flag, which a failure reports. */
  readonly declaration: PropertyDeclaration;
}

/** A flag's consumed facts agree by content, so a fresh reference to equal data reuses its result. */
const readsSameValue = (left: unknown, right: unknown) => sameModelValue(left, right);

/**
 * Evaluate one flag expression at its host, or keep its held result when every read agrees.
 * @param state - Current input, context and decision registers
 * @param equation - Bound flag whose readers have run
 * @param root - Publication left by prior evaluations
 * @param previous - The flag's last installed result and evidence
 * @returns The outcome, or undefined when no target is live and selects the control: the flag is
 * then read by no field and contributes nothing
 */
export const evaluateFlag = (
  state: ProjectionState,
  equation: Extract<Equation, { kind: 'flag' }>,
  root: ProjectedField,
  previous: GateCell | undefined,
): FlagOutcome | undefined => {
  const { rule } = equation;
  const declaration = readSelectingDeclaration(equation, root);
  if (!declaration) return undefined;
  const readings = rule.reads.map((path) =>
    readPointerSegment(path, 0) === PointerOperator.Context
      ? state.input.context
      : readProjectionOutput(root, path),
  );
  const host = findProjectedField(root, rule.host);
  const proof: GateProof = [
    rule.expression,
    rule.host,
    host?.source.slot,
    host?.source.instance,
    host?.template.id,
    readings.length,
    ...readings,
  ];
  if (previous && agreesWithHeldEvidence(state, previous.proof, proof, readsSameValue))
    return { value: previous.value, proof: previous.proof, declaration };
  try {
    return { value: Boolean(rule.expression.evaluate(readings)), proof, declaration };
  } catch (cause) {
    const { schemaPath } = rule.expression;
    return {
      declaration,
      error: new SchemaFormError(
        FormErrorCode.ExpressionThrew,
        `State key expression failed at ${schemaPath}`,
        { path: rule.host, schemaPath, cause },
      ),
    };
  }
};
