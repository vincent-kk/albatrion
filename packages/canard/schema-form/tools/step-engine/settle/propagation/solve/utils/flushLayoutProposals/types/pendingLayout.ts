import type { LayoutProposal } from '../../../../types/layoutProposal';
import type { ReactionAncestry, BoundReactionRequest } from '../../../../types/reactionLineage';

/** One projected extent or property qualified at the same pre-layer checkpoint. */
export interface PendingLayout {
  /** Occurrence whose binding or extent is waiting. */
  readonly id: number;
  /** Calculated contents and their formula authority. */
  readonly proposal: LayoutProposal;
  /** Enclosing ancestry joined with the writes of this Solve. */
  readonly inherited: ReactionAncestry | undefined;
  /** Charges the next layout would incur, if any. */
  readonly requests: readonly BoundReactionRequest[];
  /** Current authored layout order. */
  readonly layout: readonly number[];
}
