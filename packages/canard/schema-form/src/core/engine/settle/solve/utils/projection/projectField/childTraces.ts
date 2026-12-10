import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionParent } from '../../../types/projectionParent';
import type { ProjectionState } from '../../../types/projectionState';

/** The parent facts a field's projection reads; a reopened owner supplies the same members. */
export type ChildTraceParent = Pick<
  ProjectionParent,
  'requiredNames' | 'origin' | 'composesClosure' | 'openingLoad' | 'sources' | 'ancestors' | 'rank'
>;

/** What one field's projection read from outside its own subtree, with the readers that read it again. */
export interface ChildTrace {
  /** Values read from the parent, in the order `readParent` lists them; empty at the root. */
  readonly parent: readonly unknown[];
  /** Values read from the registers, in the order `readRegisters` lists them. */
  readonly registers: readonly unknown[];
  /** Read the same parent facts from an owner. */
  readonly readParent: (parent: ChildTraceParent) => unknown[];
  /** Read the same register entries from a projection state. */
  readonly readRegisters: (state: ProjectionState) => unknown[];
}

/**
 * Reads recorded by the projection that collects equations, keyed by the field it produced; a reopened
 * container shares such a field only when `isChildTraceCurrent` finds every read unchanged.
 */
export const childTraces = new WeakMap<ProjectedField, ChildTrace>();
