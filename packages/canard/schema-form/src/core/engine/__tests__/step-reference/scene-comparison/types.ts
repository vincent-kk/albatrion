import type { BoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

/** A source row whose scene stays in the shared catalogue. */
export interface CatalogueEntry {
  /** Source fixture basename, including its directory family. */
  file: string;
  /** Requirement line label or boundary scene identifier. */
  line: string;
  /** Original scene and modes. */
  scene: BoundaryScene;
}

/** How the reference's observable behavior compares with the scene target. */
export type Classification =
  | 'same'
  | 'differs'
  | 'error as expected'
  | 'error differs'
  | 'outside'
  | 'unset';

/** A single supported reading compared with its target. */
export interface Difference {
  /** Full observation label, including a note prefix where present. */
  probe: string;
  /** Value read from the reference. */
  reference: unknown;
  /** Required value, or pinned value for an open scene. */
  expected: unknown;
  /** Current engine value when the scene records one. */
  known?: unknown;
}

/** Comparison results for one executable schema and mode. */
export interface Comparison {
  /** Classification before wrapping an unsetValue scene. */
  classification: Exclude<Classification, 'unset'>;
  /** Observations with no corresponding reference channel. */
  unanswered: string[];
  /** Supported observations whose values differ. */
  differences: Difference[];
  /** Supported readings used to identify switch effects. */
  readings: Record<string, unknown>;
  /** First unsupported vocabulary item or step, if any. */
  outside?: string;
  /** Actual and target error spellings, including equivalent errors. */
  errors: Difference[];
}
