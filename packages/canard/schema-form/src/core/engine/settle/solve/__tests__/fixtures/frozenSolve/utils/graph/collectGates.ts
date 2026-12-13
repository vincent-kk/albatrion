// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { PropertyDeclaration } from '../../../../../../../blueprint/index';
import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { bindDeclarationGates } from '../selection/bindDeclarationGates';
import { canChangeRaw } from '../selection/canChangeRaw';
import { compareDeclarations } from '../selection/compareDeclarations';
import { hasTypeEffect } from '../selection/hasTypeEffect';
import { hasValueFacet } from '../selection/hasValueFacet';
import { readSelectedDefault } from '../selection/readSelectedDefault';

/** Unique condition invocation and the output addresses its decision influences. */
export interface GateTargets {
  /** Concrete invocation, shared between its selected declarations. */
  readonly occurrence: BoundGate;
  /** First target contribution for ordered occurrence reports. */
  readonly reportingDeclaration?: PropertyDeclaration;
  /** Current addresses possibly affected by its decision. */
  readonly targets: ReadonlySet<string>;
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
  const gates = new Map<
    string,
    {
      occurrence: BoundGate;
      enclosingScopes: BoundGate[];
      targets: Set<string>;
      rawTargets: Set<string>;
      typeTargets: Set<string>;
      strategyTargets?: Set<string>;
      readingTargets: Set<string>;
      defaultTargets: Set<string>;
      reportingDeclaration?: PropertyDeclaration;
    }
  >();
  const pending = [root];
  for (const field of pending) {
    pending.push(...(field.equationChildren ?? field.children));
    for (const declaration of field.declarations) {
      if (declaration.gates.length === 0) continue;
      const changesValue = hasValueFacet(declaration);
      const changesType = hasTypeEffect(declaration);
      const changesStrategy = declaration.strategyVote !== undefined;
      const changesDefault = readSelectedDefault([declaration]) !== undefined;
      const visited = new Map<BoundGate, boolean>();
      for (const gate of bindDeclarationGates(
        state,
        declaration,
        field.pointer,
      )) {
        const stack = [gate];
        const changesRaw = canChangeRaw(field, declaration, gate);
        for (const occurrence of stack) {
          const previous = visited.get(occurrence);
          if (previous === true || (previous === false && !changesRaw))
            continue;
          visited.set(occurrence, changesRaw);
          stack.push(...occurrence.prerequisites);
          let entry = gates.get(occurrence.key);
          if (!entry) {
            entry = {
              occurrence,
              enclosingScopes: [],
              targets: new Set(),
              rawTargets: new Set(),
              typeTargets: new Set(),
              readingTargets: new Set(),
              defaultTargets: new Set(),
            };
            gates.set(occurrence.key, entry);
          }
          if (previous === undefined) entry.enclosingScopes.push(occurrence);
          if (
            field.template.kind !== 'virtual' &&
            (declaration.role === 'declaration' ||
              changesValue ||
              changesStrategy ||
              changesDefault)
          ) {
            entry.targets.add(field.pointer);
            if (
              (field.pointer !== occurrence.host ||
                declaration.scope === 'node' ||
                changesValue ||
                changesStrategy ||
                changesDefault) &&
              (!entry.reportingDeclaration ||
                compareDeclarations(declaration, entry.reportingDeclaration) <
                  0)
            )
              entry.reportingDeclaration = declaration;
            if (changesRaw) entry.rawTargets.add(field.pointer);
            if (changesType) entry.typeTargets.add(field.pointer);
            if (changesStrategy)
              (entry.strategyTargets ??= new Set()).add(field.pointer);
            if (changesRaw || changesValue || changesStrategy)
              entry.readingTargets.add(field.pointer);
            if (changesDefault) entry.defaultTargets.add(field.pointer);
          }
        }
      }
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
