import type { Equation } from '../../../../types/equation';
import type { ComponentEntry } from './componentEntries';
import type { EquationTable } from './EquationTable';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { CandidateProjection } from '../../../projection/candidate/rows/CandidateProjection';
import type { CheckpointVersion } from '../../../projection/candidate/rows/CheckpointRows';
import type { CheckpointReadings } from '../../../view/CheckpointReadings';
import type { LayoutRelationJournal } from './LayoutRelationJournal';

/** Current graph and both adjacency directions in authored occurrence ordinals. */
export interface LayoutRelation {
  /** True when load protection can contribute default and initial-type incidences. */
  readonly hasLoadIncidences: boolean;
  /** Identity of the fixed protection shared by discovery layouts. */
  readonly loadScope?: object;
  /** True when an authored gate can consume load-dependent facts. */
  readonly hasGates: boolean;
  /** Current registered readers indexed by the addresses and channels they consume. */
  readonly index: EquationReadIndex;
  /** Raw addresses where a type switch can replace the source supplier. */
  readonly replacements: ReadonlySet<string>;
  /** Stable reader identities aligned with current scheduling ordinals. */
  readonly readerIds: readonly number[];
  /** Occurrence page addresses aligned with the same scheduling ordinals. */
  readonly readerRows: readonly number[];
  /** Ordered gate and formula bindings without persistent derived wrappers. */
  readonly occurrences: EquationTable;
  /** Canonical equation records on explicit whole-relation observation. */
  readonly equations: readonly Equation[];
  /** Array addresses that mask trailing positions. */
  readonly trimmed: readonly string[];
  /** Reader rows containing predecessors in writer order. */
  readonly edges: readonly (readonly number[])[];
  /** Writer rows containing readers in reader order. */
  readonly readers: readonly (readonly number[])[];
  /** Loop membership and exceptions to authored ordinal completion positions. */
  readonly componentEntries: (ComponentEntry | undefined)[];
  /** First uncertified component chained through the existing relation coordinates. */
  retryOrdinal?: number;
  /** The installed completion coordinates descend from reversed authored roots. */
  readonly isReverseIndependent: boolean;
  /** Canonical order of sorted member ordinals when observed as rows. */
  readonly components: readonly (readonly number[])[];
  /** Component order with the independent authoring traversal reversed. */
  readonly reverseComponents: readonly (readonly number[])[];
}

/** Private working ownership of the relation through discovery. */
export interface LayoutRelationOwner {
  /** Solve-local reach through the occurrence pages. */
  candidate?: CandidateProjection;
  /** Last selected comparison checkpoint, including after a diagnostic hides its live bindings. */
  selectedReadings?: CheckpointReadings;
  /** Geometry completed by a caller that has not requested a solved view. */
  unpublishedCheckpoint?: () => CheckpointVersion | undefined;
  /** Comparison geometry when the mount's first Solve supplied only a diagnostic. */
  diagnosticCheckpoint?: CheckpointVersion;
  /** Reader buckets touched by the current Solve. */
  journal?: LayoutRelationJournal;
  /** Last candidate relation, released with the mounted or discarded owner. */
  current?: LayoutRelation;
  /** Whether the current comparison rows may supply successful calculations. */
  allowsHeld?: boolean;
  /** Context used when the current comparison rows completed. */
  context?: unknown;
}

/** Previous boundaries required for local splitting and merging. */
export type LayoutPartition = Pick<LayoutRelation, 'edges' | 'equations' | 'components'>;
