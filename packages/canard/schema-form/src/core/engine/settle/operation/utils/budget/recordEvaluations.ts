import { FormErrorCode } from '@/schema-form/errors';

import type { FieldPath, InstanceId } from '../../../types/address';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { FieldReading } from '../../../types/solvedState';
import { readRefusedTarget } from './recordEvaluations/readRefusedTarget';

/** Current failure with a statically present error for the edge. */
export type FailedEvaluation = DeclarationEvaluation & {
  readonly error: NonNullable<DeclarationEvaluation['error']>;
  /** Refused handler destination, used for ordering without changing occurrence identity. */
  readonly reportTarget?: FieldPath;
};

/**
 * Keep latest surviving failures without losing their occurrence order.
 * @param failures - Working tracker local to this operation
 * @param evaluations - Successful and failed evaluations in reported order
 * @param fields - Layout against which handler sources and targets were read
 */
export function recordEvaluations(
  failures: Map<string, FailedEvaluation | undefined>,
  evaluations: readonly DeclarationEvaluation[],
  fields?: ReadonlyMap<InstanceId, FieldReading>,
): void {
  for (const evaluation of evaluations) {
    const { instance, declaration, target, error } = evaluation;
    const key = JSON.stringify([instance, declaration, target?.slot]);
    if (error === undefined) {
      if (failures.has(key)) failures.set(key, undefined);
    } else {
      failures.set(key, {
        ...evaluation,
        error,
        occurrence: evaluation.occurrence ?? fields?.get(instance)?.path,
        ...(fields &&
          (error.code === FormErrorCode.InjectTargetMissing ||
            error.code === FormErrorCode.InvalidVirtualNodeValues) &&
          typeof error.details.path === 'string' && {
            reportTarget: readRefusedTarget(fields, error.details.path),
          }),
      });
    }
  }
}
