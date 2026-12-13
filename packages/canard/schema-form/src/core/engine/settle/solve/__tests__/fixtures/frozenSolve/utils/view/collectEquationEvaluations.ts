// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { InstanceId } from '../../../../../../types/address';
import type { DeclarationEvaluation } from '../../../../../../types/settlementFailure';
import type { EquationFact } from '../../../../../types/equationFact';
import type { ProjectedField } from '../../../../../types/projectedField';

/**
 * Attach canonical owning lifetimes to evaluated declarations.
 * @param outcomes - Latest invocation facts in authored order
 * @param instances - Canonical current lifetimes by pointer
 * @param root - Projected tree containing each current or latent target
 * @returns Occurrence-keyed updates for settlement's failure tracker
 */
export const collectEquationEvaluations = (
  outcomes: readonly EquationFact[],
  instances: ReadonlyMap<string, InstanceId>,
  root: ProjectedField,
): DeclarationEvaluation[] => {
  const targets = new Map<string, ProjectedField>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    if (field.isLive || !targets.has(field.pointer))
      targets.set(field.pointer, field);
  }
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
      const field = target === undefined ? undefined : targets.get(target);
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
      const host = targets.get(pointer);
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
