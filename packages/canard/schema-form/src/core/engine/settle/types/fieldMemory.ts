import type { DeclarationKey, InstanceId } from './address';
import type { ModelValue } from './modelData';

/** Comparison key for a held formula, with one projected output per dependency in stable order. */
export interface DerivedKey {
  /** Authored occurrence that supplied the formula. */
  readonly declaration: DeclarationKey;
  /** Captured outputs, including absent dependencies. */
  readonly inputs: readonly ModelValue[];
}

/**
 * Memory stored with the lifetime in the node record. The operation holds working copies;
 * commit persists them and clears the key and default mark for an inactive lifetime.
 */
export interface FieldMemory {
  /** Key from the last successful advance, absent if never advanced or cleared. */
  readonly derivedKey?: DerivedKey;
  /** True once the default candidate was taken, even if its write was equal. */
  readonly hasTakenDefault?: true;
  /** Last committed Edited flag. */
  readonly isEdited: boolean;
  /** Last committed Touched flag. */
  readonly isTouched: boolean;
  /** Prior decision per attached resetInteraction occurrence, including false. */
  readonly resetInteractionDecisions: readonly {
    /** Attached canonical predicate occurrence whose result survived commit. */
    readonly declaration: DeclarationKey;
    /** Prior successful truth value, reused after a later temporary failure. */
    readonly value: boolean;
  }[];
}

/** Working or committed memory indexed by the lifetime that owns it. */
export type MemoryByInstance = ReadonlyMap<InstanceId, FieldMemory>;
