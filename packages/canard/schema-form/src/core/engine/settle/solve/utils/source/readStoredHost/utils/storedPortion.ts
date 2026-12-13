import type {
  BlueprintNode,
  StoredSourceAddress,
  getFeatureNodeIndex,
} from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import type { SolveInput } from '../../../../../types/solve';
import type { FieldSource } from '../../../../../types/sourceState';
import type { ProjectedField } from '../../../../types/projectedField';

/** Typed object key or installed array position. */
export type StoredChildKey = string | number;

/** Fixed analysis and source lookup supplied by the enclosing Solve. */
export interface StoredRead {
  /** Derived targets for the current blueprint. */
  readonly index: ReturnType<typeof getFeatureNodeIndex>;
  /** Resolve a child under the owner of its installed storage. */
  readonly resolveSourceSlot: SolveInput['resolveSourceSlot'];
}

/** Source of one candidate portion before interpretation. */
export interface StoredPortion {
  /** Own value or a value embedded in an opaque payload. */
  readonly value: ModelValue;
  /** Installed or provisional split slot, when present. */
  readonly source?: FieldSource;
  /** Projection selecting the candidate that owns the source. */
  readonly projected?: ProjectedField;
  /** Source tree of the closest enclosing candidate. */
  readonly store: SolveInput['sources'];
  /** Authored shapes continuing through an opaque ancestor. */
  readonly opaque?: readonly StoredSourceAddress[];
}

/** Read a child through its typed edge and enclosing candidate. */
export type StoredChildReader = (
  part: StoredChildKey,
  fallback: ModelValue,
  layouts: readonly BlueprintNode[],
) => ModelValue;

/** Parent bindings and address masks needed to find a candidate child. */
export interface StoredChildOwner extends StoredRead {
  /** Parent's split slot when children are stored separately. */
  readonly source?: FieldSource;
  /** Source tree of the selected parent candidate. */
  readonly store: SolveInput['sources'];
  /** Authored parent layouts contributing to the static filter. */
  readonly layouts: readonly BlueprintNode[];
  /** Authored parent shapes without projected descendants. */
  readonly opaque: readonly StoredSourceAddress[];
  /** Present child projections indexed by typed key. */
  readonly children: ReadonlyMap<StoredChildKey, ProjectedField>;
}
