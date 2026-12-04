import type { Blueprint } from '../../../../../../blueprint';
import type { Equation } from '../../../../types/equation';
import type { ComponentEntry } from './readComponentOrder';
import type { EquationTable } from './EquationTable';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { LayoutShape } from './LayoutShape';
import type { HeldComponent } from '../registers/heldComponent';

/** Current graph and both adjacency directions in authored occurrence ordinals. */
export interface LayoutRelation {
  /** Exact source-independent projection coordinates for relation reuse. */
  readonly frames: LayoutShape['frames'];
  /** Authored fixed topology that keeps the relation valid without a frame table. */
  readonly fixedBlueprint?: Blueprint;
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
  /** Kept component sequence with inline singleton ordinals. */
  readonly componentOrder: readonly ComponentEntry[];
  /** Canonical order of sorted member ordinals when observed as rows. */
  readonly components: readonly (readonly number[])[];
  /** Component order with the independent authoring traversal reversed. */
  readonly reverseComponents: readonly (readonly number[])[];
}

/** Private working ownership of the relation through discovery. */
export interface LayoutRelationOwner {
  /** Last candidate relation, released with the mounted or discarded owner. */
  current?: LayoutRelation;
  /** Successful register certificates from the last complete Solve. */
  held?: Map<number, HeldComponent | undefined>;
}

/** Previous boundaries required for local splitting and merging. */
export type LayoutPartition = Pick<LayoutRelation, 'edges' | 'equations' | 'components'>;
