import type { BlueprintNode } from '../../blueprint';
import type { WriteOption } from '../../types/value';
import type { StoreOverlay } from '../utils/sources/StoreOverlay';
import type { FieldPath } from './address';
import type { FormContext, ModelValue } from './modelData';
import type { SettlementInput } from './operation';
import type { OriginalLayout } from './originalLayout';
import type { SolvedBaseline } from './solvedState';
import type { FieldSource, LoadProtection } from './sourceState';

/** Caller normalization and version anchors that survive checkpoint selection. */
export interface PreparedOperation {
  /** Effective input transport options. */
  readonly option: WriteOption;
  /** Caller sources to retain even after automatic rollback. */
  readonly sources: StoreOverlay<string, FieldSource>;
  /** Baseline excluding loaded scopes, used by reactions and departure rules. */
  readonly baseline: SolvedBaseline;
  /** Context supplied by this operation. */
  readonly context: FormContext;
  /** Raw data of the latest load. */
  readonly loadSnapshot: ModelValue;
  /** Array position alignment after the caller's structural changes. */
  readonly originalLayout?: OriginalLayout;
  /** Optional anchors belonging to a full or scoped load. */
  readonly load?: LoadProtection;
  /** Caller writes in step order, including expanded reset targets. */
  readonly writes: readonly Extract<
    SettlementInput,
    { kind: 'write' }
  >['write'][];
  /** Addresses installed directly while planning an array edit. */
  readonly writtenPaths?: readonly string[];
  /** Last readable value of a removed item or resulting array extent. */
  readonly arrayResult?: unknown;
  /**
   * Array position an update addresses, valid inside the host's extent; its value read after the commit is the
   * verb's result, so the update returns what the operation left there.
   */
  readonly updatedPosition?: {
    /** Layouts of the array host. */
    readonly layouts: readonly BlueprintNode[];
    /** Array host source before the operation; its slot finds the host after the commit. */
    readonly host: FieldSource;
    /** Updated position. */
    readonly index: number;
  };
  /** A membership or opaque-entry edit directly changed the caller source checkpoint. */
  readonly hasCallerSourceEdits?: boolean;
  /** An inserted position must install supplied data even if the old occupant read equally. */
  readonly installedValue?: boolean;
  /** Canonical input address when the recognized copied data has a back edge. */
  readonly refusedValuePath?: string;
  /** First supplied field outside the implementation's recursive depth. */
  readonly recursiveInputRefusal?: FieldPath;
}
