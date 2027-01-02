import type { FieldNodeRecord } from '../../../../../structures/record';
import type { Reading } from '../../../structures/contract/types/calculator';

/** The lifetimes one outcome published, in the order their readings were installed; filled by `publishLifetimeReadings`. */
export interface PublishedLifetimes<Self extends FieldNodeRecord<Self>> {
  /** The record of each published lifetime. Kind: operation scratch. */
  readonly nodes: Self[];
  /** The reading installed on each record, at the same index as its record. Kind: operation scratch. */
  readonly readings: Reading[];
  /** The indexes whose `childRefs` differs by identity from the reading installed before. Kind: operation scratch. */
  readonly relinked: number[];
}
