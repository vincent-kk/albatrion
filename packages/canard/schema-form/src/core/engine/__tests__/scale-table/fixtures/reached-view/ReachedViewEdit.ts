import type { FieldNode } from '@/schema-form/core';

/** One observed edit and its full expected publication. */
export interface ReachedViewEdit {
  readonly root: FieldNode;
  readonly path: readonly (string | number)[];
  readonly reached: readonly (readonly (string | number)[])[];
  readonly value: unknown;
  readonly expected: unknown;
  /** The measured operation on the target when it is not `setValue(value)`. */
  readonly apply?: (target: FieldNode) => void;
}
