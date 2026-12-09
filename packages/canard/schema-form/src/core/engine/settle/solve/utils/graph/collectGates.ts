import type { PropertyDeclaration } from '../../../../blueprint';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { compareDeclarations } from '../selection/compareDeclarations';
import { cloneFieldGateTargets } from './collectGates/cloneFieldGateTargets';
import { collectFieldGateTargets } from './collectGates/collectFieldGateTargets';
import type { FieldGateTargets } from './collectGates/fieldGateTargets';
import { mergeFieldGateTargets } from './collectGates/mergeFieldGateTargets';

/** Unique condition invocation and the output addresses its decision influences. */
export interface GateTargets {
  /** Concrete invocation, shared between its selected declarations. */
  readonly occurrence: BoundGate;
  /** First target contribution for ordered occurrence reports. */
  readonly reportingDeclaration?: PropertyDeclaration;
  /** Current addresses possibly affected by its decision. */
  readonly targets: ReadonlySet<string>;
  /** Whether a virtual or metadata facet falls outside the known value target addresses. */
  readonly hasUnlistedProjectionTargets?: true;
  /** Target admissions and formula choices affecting a raw read. */
  readonly rawTargets: ReadonlySet<string>;
  /** Fields whose type can change access to a descendant. */
  readonly typeTargets: ReadonlySet<string>;
  /** Targets whose selected votes can change descendant admission. */
  readonly strategyTargets?: ReadonlySet<string>;
  /** Targets whose liveness, source interpretation or output can change. */
  readonly readingTargets: ReadonlySet<string>;
  /** Targets where this gate can change the selected default by key presence. */
  readonly defaultTargets: ReadonlySet<string>;
}

/**
 * Gather concrete gates including the alternatives suppressed at the first projection.
 * @param state - Local compiled expression index
 * @param root - Provisional tree of occurrences
 * @returns One entry per condition invocation in authored order
 */
export const collectGates = (
  state: ProjectionState,
  root: ProjectedField,
): GateTargets[] => {
  const gates = new Map<string, FieldGateTargets>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...(field.equationChildren ?? field.children));
    const contributions = collectFieldGateTargets(state, field);
    for (const contribution of contributions) {
      const { occurrence } = contribution;
      const aggregate = gates.get(occurrence.key);
      if (aggregate) mergeFieldGateTargets(aggregate, contribution);
      else gates.set(occurrence.key, cloneFieldGateTargets(contribution));
    }
  }
  return [...gates.values()]
    .map(({ occurrence, enclosingScopes, ...targets }) => ({
      ...targets,
      occurrence: shareGateAdmission(occurrence, enclosingScopes),
    }))
    .sort((left, right) =>
      compareDeclarations(
        left.occurrence.declaration,
        right.occurrence.declaration,
      ),
    );
};

/**
 * Attach the admission scopes of a condition's single shared register.
 * @param occurrence - First invocation, whose reads and authored rank identify the register.
 * @param alternatives - Concrete enclosing scopes that can admit the same invocation.
 * @returns The raw condition invocation with its combined admission.
 */
function shareGateAdmission(
  occurrence: BoundGate,
  alternatives: readonly BoundGate[],
): BoundGate {
  if (alternatives.length === 1) return occurrence;
  if (alternatives.some(({ prerequisites }) => prerequisites.length === 0))
    return { ...occurrence, prerequisites: [] };
  const dependencyKeys = new Set<string>();
  for (const { prerequisites } of alternatives)
    for (const { key } of prerequisites) dependencyKeys.add(key);
  return { ...occurrence, admission: { alternatives, dependencyKeys } };
}
