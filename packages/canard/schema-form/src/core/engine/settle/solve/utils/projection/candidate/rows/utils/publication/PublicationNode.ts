import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationSlot } from './PublicationSlot';

/** A run of `gap` consecutive holes: positions with no lifetime. */
export interface PublicationGap {
  readonly gap: number;
}

/**
 * A balanced ordered branch, keyed by the adjacent leaf pair it separates. Two gap leaves are never
 * adjacent, so one leaf of the pair is a lifetime and the key is total and distinct per sequence.
 */
export interface PublicationBranch {
  readonly left: PublicationNode;
  readonly right: PublicationNode;
  /** First leaf of the branch when it is a lifetime, absent when it is a gap leaf. */
  readonly head: InstanceId | undefined;
  /** Last leaf of the branch when it is a lifetime, absent when it is a gap leaf. */
  readonly tail: InstanceId | undefined;
  /** Lifetime keying this branch's parent link: the right subtree's head, else the left subtree's tail. */
  readonly key: InstanceId;
  /** `RightStart` when `key` is the right subtree's head, `LeftEnd` when it is the left subtree's tail. */
  readonly slot: PublicationSlot;
  /** First lifetime of the branch, absent when it holds only holes. */
  readonly first: InstanceId | undefined;
  /** Number of lifetimes. */
  readonly size: number;
  /** Number of positions: lifetimes and holes. */
  readonly width: number;
  readonly height: number;
}

/** A lifetime leaf, a gap leaf or a branch. A publication order holds no gap leaves. */
export type PublicationNode = InstanceId | PublicationGap | PublicationBranch;
