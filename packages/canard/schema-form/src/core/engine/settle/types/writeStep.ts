import type { Blueprint } from '../../blueprint';
import type { FieldPath } from './address';
import type { LineageCounts } from './budget';
import type { ModelValue } from './modelData';
import type { SolvedBaseline } from './solvedState';
import type { SourceEditor } from './sourceInstall';
import type {
  FieldSource,
  LoadProtection,
  ReadProtectionTypes,
} from './sourceState';
import type { Write } from './write';

/** One effective write, as observed by the next Solve and the remaining writes in this step. */
export interface AppliedWrite {
  /** Resolved target used by the overlay. */
  readonly path: FieldPath;
  /** Working value over the prior solved output, including retained keys for a merge. */
  readonly value: ModelValue;
  /** Effective payload as supplied, without retained keys from the working value. */
  readonly suppliedValue: ModelValue;
  /** Provenance within this step, including a clear or compound replacement. */
  readonly write: Write;
  /** Whole installation used for a selected terminal's patch or load fill. */
  readonly installedMode?: Write['mode'];
  /** Declared and raw places actually supplied by the payload. */
  readonly suppliedPaths: readonly FieldPath[];
  /** Canonical addresses where the write layer installed sources, including recursive children. */
  readonly writtenPaths: readonly string[];
  /** First address outside the supported depth of a supplied recursive value. */
  readonly recursiveInputRefusal?: FieldPath;
  /** Whether the whole write differs from the complete reading before this step. */
  readonly invalidatesDescendants: boolean;
  /** Causal chain of the firing that supplied this write. */
  readonly inheritedCounts: LineageCounts;
  /** New bindings observed as this write is applied. */
  readonly allocations?: WriteAllocations;
}

/** Local transaction for one caller step, default, or injection layer. */
export interface WriteStep {
  /** Analysis used to bind decoded names. */
  readonly blueprint: Blueprint;
  /** Raw working version, frozen until the step finishes. */
  readonly sources: SourceEditor;
  /** Installation before any write in this step. */
  readonly stepStartSources: ReadonlyMap<string, FieldSource>;
  /** Published readings used to judge the first write. */
  readonly baseline: SolvedBaseline;
  /** Additional filtering of a load operation. */
  readonly load?: LoadProtection;
  /** Selected field kinds in the complete solution preceding this layer. */
  readonly readProtectionTypes?: ReadProtectionTypes;
  /** Edits staged before the current entry, in application order. */
  readonly applied: AppliedWrite[];
  /** Address scopes explicitly reached by writes, including equal writes. */
  readonly addressedWrites?: Map<string, boolean>;
  /** Collect addresses of cyclic inputs refused while resolving this step. */
  readonly refuseValue?: (path: string) => void;
}

/** Previously absent slots and sparse array positions allocated by one effective write. */
export interface WriteAllocations {
  /** Fully bound slots, including named ancestors and supplied payloads. */
  readonly slots: readonly string[];
  /** Half-open ranges of unaddressed positions below an extending write. */
  readonly gaps: readonly (ArrayAllocation & { readonly parent: string })[];
}

/** A contiguous range of array positions allocated together. */
export interface ArrayAllocation {
  /** First newly allocated index. */
  readonly start: number;
  /** Index just beyond the newly allocated positions. */
  readonly end: number;
}

/** Precedence and ancestry of an allocating write. */
export interface WriteBirth {
  /** Apply order within the current step. */
  readonly ordinal: number;
  /** Lineage passed to all places allocated by the write. */
  readonly lineage: LineageCounts;
}

/** One step's indexed allocation facts, read without looking up sources. */
export interface WriteBirths {
  /** First allocating write, indexed by actual slot. */
  readonly slots: ReadonlyMap<string, WriteBirth>;
  /** Non-overlapping runs of implied positions, indexed by the owning array slot. */
  readonly gaps: ReadonlyMap<string, readonly (ArrayAllocation & WriteBirth)[]>;
}
