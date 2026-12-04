import type { Equation } from '../../../../types/equation';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { ReadIncidence } from './readIncidence';
import type { LayoutShape } from './LayoutShape';
import type { HeldComponent } from '../registers/heldComponent';

/** Current graph and both adjacency directions in authored occurrence ordinals. */
export interface LayoutRelation {
  /** Exact source-independent projection coordinates for relation reuse. */
  readonly frames: LayoutShape['frames'];
  /** True when load protection can contribute default and initial-type incidences. */
  readonly hasLoadIncidences: boolean;
  /** True when an authored gate can consume load-dependent facts. */
  readonly hasGates: boolean;
  /** Current registered readers indexed by the addresses and channels they consume. */
  readonly index: EquationReadIndex;
  /** Bucket registrations owned by active reader identities. */
  readonly footprints: Map<number, ReadIncidence[]>;
  /** Raw addresses where a type switch can replace the source supplier. */
  readonly replacements: ReadonlySet<string>;
  /** Stable reader identities aligned with current scheduling ordinals. */
  readonly readerIds: readonly number[];
  /** Current bound occurrences without held source values. */
  readonly equations: readonly Equation[];
  /** Array addresses that mask trailing positions. */
  readonly trimmed: readonly string[];
  /** Reader rows containing predecessors in writer order. */
  readonly edges: readonly (readonly number[])[];
  /** Writer rows containing readers in reader order. */
  readonly readers: readonly (readonly number[])[];
  /** Canonical order of sorted member ordinals. */
  readonly components: readonly (readonly number[])[];
  /** Component order with the independent authoring traversal reversed. */
  readonly reverseComponents: readonly (readonly number[])[];
}

/** Private working ownership of the relation through discovery. */
export interface LayoutRelationOwner {
  /** Last candidate relation, released with the mounted or discarded owner. */
  current?: LayoutRelation;
  /** Successful register certificates from the last complete Solve. */
  held?: ReadonlyMap<string, HeldComponent>;
}

/** Previous boundaries required for local splitting and merging. */
export type LayoutPartition = Pick<LayoutRelation, 'edges' | 'equations' | 'components'>;
