import { FormErrorCode } from '@/schema-form/errors';
import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { SolveInput } from '../../../../types/solve';
import type { EquationFact } from '../../../types/equationFact';
import { openLayoutRelation } from '../../graph/settleLayout/relations/openLayoutRelation';

/**
 * Reach the exact downstream selection targets of changed or failed decision registers.
 * @param owner - Current Solve relation, sharing the selected equation identity table
 * @param decisions - Decision keys whose visible result changed
 * @param outcomes - Evaluated occurrences, including failed conditions with no replacement register
 * @param outputs - Exact changed output targets, before expanding them into ancestor routes
 * @returns Encoded immediate child routes keyed by their projected ancestor pointers.
 */
export function indexPublicationGateTargets(
  owner: NonNullable<SolveInput['canonicalBindings']>['owner'],
  decisions: ReadonlySet<string>,
  outcomes: readonly EquationFact[],
  outputs?: Set<string>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const branches = new Map<string, Set<string>>();
  const occurrences = openLayoutRelation(owner).current?.occurrences;
  if (!occurrences) return branches;
  const reached = new Set(decisions);
  for (const { error, declaration, pointer, target } of outcomes) {
    if (!error) continue;
    const kind = error.code === FormErrorCode.GuardFailed ? 'if' : 'active';
    reached.add(JSON.stringify([kind, declaration, pointer, target]));
  }
  for (const key of reached) {
    const ordinal = occurrences.gateOrdinal(key);
    const equation = ordinal === undefined ? undefined : occurrences.read(ordinal);
    if (equation?.kind !== 'gate') continue;
    for (const target of equation.targets) {
      outputs?.add(target);
      for (let end = target.length; end > 0;) {
        const parentEnd = readParentPointerEnd(target, end);
        const parent = target.slice(0, parentEnd);
        let children = branches.get(parent);
        if (!children) branches.set(parent, (children = new Set()));
        children.add(target.slice(parentEnd + 1, end));
        end = parentEnd;
      }
    }
  }
  return branches;
}
