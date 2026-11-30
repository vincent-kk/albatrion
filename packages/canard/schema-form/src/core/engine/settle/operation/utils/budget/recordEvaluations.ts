import type { DeclarationEvaluation } from '../../../types/settlementFailure';

/** Current failure with a statically present error for the edge. */
export type FailedEvaluation = DeclarationEvaluation & {
  readonly error: NonNullable<DeclarationEvaluation['error']>;
};

/**
 * Keep latest surviving failures without losing their occurrence order.
 * @param failures - Working tracker local to this operation
 * @param evaluations - Successful and failed evaluations in reported order
 */
export function recordEvaluations(
  failures: Map<string, FailedEvaluation>,
  evaluations: readonly DeclarationEvaluation[],
): void {
  for (const evaluation of evaluations) {
    const { instance, declaration, target, error } = evaluation;
    const key = JSON.stringify([instance, declaration, target?.slot]);
    if (error === undefined) failures.delete(key);
    else failures.set(key, { ...evaluation, error });
  }
}
