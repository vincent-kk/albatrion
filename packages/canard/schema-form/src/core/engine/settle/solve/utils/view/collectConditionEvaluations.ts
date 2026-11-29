import type { InstanceId } from '../../../types/address';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { ConditionResult } from '../../types/conditionResult';

/**
 * Attach owning lifetimes to attempted condition clauses.
 * @param outcomes - Latest evaluation outcome per bound occurrence
 * @param instances - Canonical current lifetimes by bound pointer
 * @returns Occurrence-keyed updates for settlement's failure tracker
 */
export const collectConditionEvaluations = (
  outcomes: ConditionResult['outcomes'],
  instances: ReadonlyMap<string, InstanceId>,
): DeclarationEvaluation[] =>
  outcomes.flatMap(({ occurrence, error }) => {
    const instance = instances.get(occurrence.host);
    return instance === undefined
      ? []
      : [{ instance, declaration: occurrence.gate.schemaPath, error }];
  });
