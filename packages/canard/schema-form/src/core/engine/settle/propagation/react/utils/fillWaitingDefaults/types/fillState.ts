/**
 * The waiting relation of one default fill and the readiness read from it (MODEL 251-253), held by
 * `fillWaitingDefaults` for one operation. Built when P grows; between two growths each fill removes its field by
 * contraction (reachability among the remaining fields is kept), so the groups and the group graph stay as built.
 * Positions index `fields`, the fields of P at the last growth.
 */
export interface FillState {
  /** The fields of P at the last growth, in pending order; a filled field keeps its position. Kind: rule state of the fill, held for the operation. */
  readonly fields: number[];
  /** Field -> its position in `fields`. Kind: rule state of the fill, held for the operation. */
  readonly at: Map<number, number>;
  /** The unfilled fields of P. Kind: rule state of the fill, held for the operation. */
  readonly unfilledFields: Set<number>;
  /** The fields each field of P waits on; no entry for a field that waits on none. Kind: rule state of the fill, held for the operation. */
  readonly direct: Map<number, readonly number[]>;
  /** The fields of P that wait on each field. Kind: rule state of the fill, held for the operation. */
  readonly into: Map<number, Set<number>>;
  /** Per position: an unfilled field that is live, has a default and an empty place. Kind: rule state of the fill, held for the operation. */
  readonly candidate: boolean[];
  /** Per position: its group, the strongly connected part of the relation at the last growth. Kind: rule state of the fill, held for the operation. */
  readonly group: Int32Array;
  /** The positions grouped by group, groups in completion order, each group's positions in the order it completed them. Kind: rule state of the fill, held for the operation. */
  readonly memberAt: Int32Array;
  /** Per group: the end of its positions in `memberAt`; they start at the previous group's end (0 for group 0). Kind: rule state of the fill, held for the operation. */
  readonly memberEnd: Int32Array;
  /** Per group: the distinct other groups that wait on it by one edge; undefined while there is none. Kind: rule state of the fill, held for the operation. */
  readonly predecessorGroups: (number[] | undefined)[];
  /** Per group: the number of its candidates. Kind: rule state of the fill, held for the operation. */
  readonly has: Int32Array;
  /** Per group: 1 when it holds a candidate or one of its direct successor groups is active. Kind: rule state of the fill, held for the operation. */
  readonly active: Uint8Array;
  /** Per group: the number of its active direct successor groups; its candidates are ready at 0. Kind: rule state of the fill, held for the operation. */
  readonly count: Int32Array;
  /** Per position: its place among the fields of P in merge order. Kind: rule state of the fill, held for the operation. */
  readonly order: Int32Array;
  /** Candidates pushed when they became ready, a binary min-heap of positions keyed by `order`, validated when popped. Kind: rule state of the fill, held for the operation. */
  readonly ready: number[];
  /** Per position: the stamp of the last predecessor walk that met it. Kind: operation scratch. */
  readonly seenAt: Int32Array;
  /** The number of candidates. Kind: rule state of the fill, held for the operation. */
  candidates: number;
  /** The stamp of the current predecessor walk. Kind: operation scratch. */
  walk: number;
}
