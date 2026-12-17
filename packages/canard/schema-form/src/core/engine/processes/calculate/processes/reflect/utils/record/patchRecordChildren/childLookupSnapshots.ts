import type { FieldNodeRecord } from '../../../../../../../structures/record';

/** An ordered lookup's value vector and the shared, append-only positions of its names. */
export interface ChildLookupSnapshot<Self = unknown> {
  /** Reusing a name here never changes its position in an older value vector. */
  positions: Map<string, number>;
  /** The records this publication exposes. An unset position is absent. */
  values: (Self | undefined)[];
  /** The layout's ordered keys, independent of later record relocations. */
  keys: string[];
}

/** The latest draft and its lazily published lookup for a continuing record. */
export interface ChildLookupState<Self = unknown> {
  /** Absent after a full child publication. */
  snapshot: ChildLookupSnapshot<Self> | undefined;
  /** Undefined until the first read of this publication. */
  lookup: object | null | undefined;
}

/** Each stored snapshot contains the same record type as its owner. */
interface ChildLookupSnapshots {
  /** The parent's current draft and published lookup, if installed. */
  get<Self extends FieldNodeRecord<Self>>(node: Self): ChildLookupState<Self> | undefined;
  /** Store a new publication state for this parent. */
  set<Self extends FieldNodeRecord<Self>>(node: Self, state: ChildLookupState<NoInfer<Self>>): void;
}

/** Read the current value vector without exposing the lookup to a reader. */
export const childLookupSnapshots: ChildLookupSnapshots = new WeakMap<object>();
