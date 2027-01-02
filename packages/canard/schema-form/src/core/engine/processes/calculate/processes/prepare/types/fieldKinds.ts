import type { ContributionInput, Kind } from '../../../structures/contract/types/graphInput';

/** Kinds of a field and the contribution that first emptied their intersection. */
export interface SolvedKinds {
  /** The solved kinds; on a conflict, the kinds of the first typed contribution. */
  readonly kinds: readonly Kind[];
  /** Whether a type that applies states them, so that they restrict the value; false for kinds that only pick the node. */
  readonly isStated: boolean;
  /** The contribution whose kinds first emptied the intersection; absent without a conflict. */
  readonly conflict?: ContributionInput;
}

/** Accepted kind bits and the non-null bits that identify the field's node type. */
export interface FieldKindBits {
  /** Accepted kinds as `K_*` bits, null included. */
  readonly mask: number;
  /** The kind bits without null (null alone when it is the only kind). */
  readonly rest: number;
}
