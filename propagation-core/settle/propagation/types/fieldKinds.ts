import type { ContributionInput, Kind } from '../../types/engineContract/formInput';

/** Kinds of a field and the contribution that first emptied their intersection. */
export interface SolvedKinds {
  /** The solved kinds; on a conflict, the kinds of the first typed contribution. */
  readonly kinds: readonly Kind[];
  /** The contribution whose kinds first emptied the intersection; absent without a conflict. */
  readonly conflict?: ContributionInput;
}

/** A field's kinds read as a node type: the kind bits, the bits without null (`K_ARRAY` alone for an array), and whether the field is an object. */
export interface FieldKindBits {
  /** Accepted kinds as `K_*` bits, null included. */
  readonly mask: number;
  /** The kind bits without null (null alone when it is the only kind). */
  readonly rest: number;
  /** Whether the field is an object branch. */
  readonly isObject: boolean;
}
