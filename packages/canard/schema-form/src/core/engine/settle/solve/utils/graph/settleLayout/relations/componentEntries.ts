/** Loops share one membership record across their authored ordinals. */
export interface ComponentMembers {
  /** All members in their authored sweep order. */
  readonly members: readonly number[];
  /** Completion position of this component in the canonical traversal. */
  readonly rank: number;
  /** Stored on the first ordinal while the loop owes an attempt. */
  readonly retry?: ComponentRetry;
}

/** A negative singleton coordinate encodes both position and a retry link. */
export type ComponentEntry = number | ComponentMembers;
/** An uncertified component owes a canonical visit even without a changed fact. */
export type ComponentRetryReason = 'declaration retry' | 'uncertified sweep';

/** Retry link stored on an existing component coordinate. */
export interface ComponentRetry {
  /** Obligation carried by the preceding layout. */
  readonly reason: ComponentRetryReason;
  /** Next uncertified ordinal, or -1 at the end. */
  readonly next: number;
}
