import type { InstanceId } from '../../../../../../../types/address';

/** A run of `gap` consecutive holes: positions with no lifetime. */
export interface PublicationGap {
  readonly gap: number;
}

/** A balanced ordered branch whose gap is named by the first lifetime on its right. */
export interface PublicationBranch {
  /** Identity distinct from every other branch, keying this branch's parent link in a sequence with holes. */
  readonly id: number;
  readonly left: PublicationNode;
  readonly right: PublicationNode;
  /** First lifetime of the branch, absent when it holds only holes. */
  readonly first: InstanceId | undefined;
  /** First lifetime of the right subtree, absent when that subtree holds only holes. */
  readonly split: InstanceId | undefined;
  /** Number of lifetimes. */
  readonly size: number;
  /** Number of positions: lifetimes and holes. */
  readonly width: number;
  readonly height: number;
}

/** A lifetime leaf, a gap leaf or a branch. A publication order holds no gap leaves. */
export type PublicationNode = InstanceId | PublicationGap | PublicationBranch;
