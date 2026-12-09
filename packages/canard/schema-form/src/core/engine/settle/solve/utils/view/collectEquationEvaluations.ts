import type { InstanceId } from '../../../types/address';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { EquationFact } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import { findReportingField } from './collectEquationEvaluations/findReportingField';

/**
 * Attach canonical owning lifetimes to evaluated declarations.
 * @param outcomes - Latest invocation facts in authored order
 * @param instances - Canonical current lifetimes by pointer
 * @param root - Projected tree containing each current or latent target
 * @returns Occurrence-keyed updates for settlement's failure tracker
 */
export const collectEquationEvaluations = (
  outcomes: readonly EquationFact[],
  instances: Pick<ReadonlyMap<string, InstanceId>, 'get'>,
  root: ProjectedField,
): DeclarationEvaluation[] => {
  return outcomes.flatMap<DeclarationEvaluation>(
    ({
      pointer,
      declaration,
      reportingDeclaration,
      target,
      error,
      refusedValuePath,
    }) => {
      const instance = instances.get(pointer);
      if (instance === undefined) return [];
      const field = target === undefined ? undefined : findReportingField(root, target);
      const evaluation = {
        instance,
        declaration,
        ...(refusedValuePath !== undefined && { refusedValuePath }),
        ...(field && {
          target: {
            path: field.source.path,
            slot: field.source.slot,
            instance: instances.get(field.pointer),
          },
        }),
      };
      if (!error) return [{ ...evaluation, error }];
      const host = findReportingField(root, pointer);
      if (!host) throw new Error(`Missing equation occurrence at ${pointer}`);
      return [
        {
          ...evaluation,
          error,
          reportingDeclaration,
          occurrence: host.source.path,
        },
      ];
    },
  );
};
