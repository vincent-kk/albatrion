import type { InstanceId } from '../../../../../../../types/address';

/** A lifetime leaf or a balanced ordered branch whose gap is named by the first lifetime on its right. */
export type PublicationNode = InstanceId | {
  readonly left: PublicationNode;
  readonly right: PublicationNode;
  readonly first: InstanceId;
  readonly split: InstanceId;
  readonly size: number;
  readonly height: number;
};
