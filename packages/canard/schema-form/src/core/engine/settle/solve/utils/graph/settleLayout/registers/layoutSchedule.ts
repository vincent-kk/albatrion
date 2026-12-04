import type { StoreOverlay } from '../../../../../utils/sources/StoreOverlay';
import type { HeldComponent } from './heldComponent';

/** Checkpoint evidence offered to one Solve and replaced only on a complete layout. */
export interface LayoutSchedule {
  /** Successful certificates from the last installed Solve or layout. */
  readonly previous: ReadonlyMap<string, HeldComponent>;
  /** Components whose preceding layout's entire sweep used held registers. */
  readonly previouslyHeld: ReadonlySet<string>;
  /** Canonical certificates prepared for the next boundary. */
  readonly completed: StoreOverlay<string, HeldComponent>;
  /** Current entirely held sweeps that discovery may continue without a new charge. */
  readonly completedHeld: Set<string>;
}
