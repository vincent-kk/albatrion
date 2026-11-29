import type { PropertyDeclaration } from '../../../../blueprint';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { bindGate } from '../selection/bindGate';
import { canChangeRaw } from '../selection/canChangeRaw';
import { compareDeclarations } from '../selection/compareDeclarations';
import { hasValueFacet } from '../selection/hasValueFacet';

/** Unique condition invocation and the output addresses its decision influences. */
export interface GateTargets {
  /** Concrete invocation, shared between its selected declarations. */
  readonly occurrence: BoundGate;
  /** First target contribution for ordered occurrence reports. */
  readonly reportingDeclaration?: PropertyDeclaration;
  /** Current addresses possibly affected by its decision. */
  readonly targets: ReadonlySet<string>;
  /** Target admissions, projection masks or formula choices affecting a raw read. */
  readonly rawTargets: ReadonlySet<string>;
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
      targets: Set<string>;
      rawTargets: Set<string>;
      reportingDeclaration?: PropertyDeclaration;
    }
  >();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    for (const declaration of field.declarations)
      for (const gate of declaration.gates) {
        const stack = [bindGate(state, gate, declaration, field.pointer)];
        for (const occurrence of stack) {
          stack.push(...occurrence.prerequisites);
          let entry = gates.get(occurrence.key);
          if (!entry) {
            entry = { occurrence, targets: new Set(), rawTargets: new Set() };
            gates.set(occurrence.key, entry);
          }
          if (
            field.template.kind !== 'virtual' &&
            (declaration.role === 'declaration' || hasValueFacet(declaration))
          ) {
            entry.targets.add(field.pointer);
            if (
              (field.pointer !== occurrence.host ||
                declaration.scope === 'node' ||
                hasValueFacet(declaration)) &&
              (!entry.reportingDeclaration ||
                compareDeclarations(declaration, entry.reportingDeclaration) <
                  0)
            )
              entry.reportingDeclaration = declaration;
            if (canChangeRaw(field, declaration, gate))
              entry.rawTargets.add(field.pointer);
          }
        }
      }
  }
  return [...gates.values()].sort((left, right) =>
    compareDeclarations(
      left.occurrence.declaration,
      right.occurrence.declaration,
    ),
  );
};
