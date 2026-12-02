import type { Blueprint } from '../../blueprint';
import type { FieldPath } from './address';
import type { ModelValue } from './modelData';
import type { LineageCounts } from './solve';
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
