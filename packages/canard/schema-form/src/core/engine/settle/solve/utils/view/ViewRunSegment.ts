/** Consecutive siblings with identical subtree coordinate widths and eligibility. */
export interface ViewRunSegment {
  readonly first: number;
  readonly until: number;
  readonly preorder: number;
  readonly live: number;
  readonly preorderWidth: number;
  readonly liveWidth: number;
  readonly eligible: boolean;
}
