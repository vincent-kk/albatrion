import type { WorkingCertificates } from './WorkingCertificates';

/** Checkpoint evidence offered to one Solve and replaced only on a complete layout. */
export interface LayoutSchedule {
  /** Components whose preceding layout's entire sweep used held registers. */
  readonly previouslyHeld: ReadonlySet<number>;
  /** Canonical certificates prepared for the next boundary. */
  readonly completed: WorkingCertificates;
  /** Current entirely held sweeps that discovery may continue without a new charge. */
  readonly completedHeld: Set<number>;
}
