import type { CheckpointVersion } from './CheckpointRows';
import type { CheckpointRadix } from './CheckpointRadix';

/** Original publication coordinates and reached addresses during one discovery sequence. */
export interface PublicationDiscovery {
  /** Selected geometry before private discovery changed any rows or allocations. */
  readonly origin: Pick<CheckpointVersion, 'rows' | 'slots' | 'order' | 'live'>;
  /** Occurrences replaced or withdrawn in a completed private discovery layout. */
  readonly rows: Set<number>;
  /** Occurrences whose conditions changed in an earlier private discovery layout. */
  readonly decisions: Set<number>;
  /** Gate keys whose published targets may change in this Solve. */
  readonly gates: Set<string>;
  /** Exact prior positions already disproved by reached rows. */
  readonly ranks: CheckpointRadix<number>;
}
