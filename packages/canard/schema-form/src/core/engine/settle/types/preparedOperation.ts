import type { WriteOption } from '../../types/value';
import type { StoreOverlay } from '../utils/operation/StoreOverlay';
import type { FieldPath } from './address';
import type { ModelData, ModelValue } from './modelData';
import type { SettlementInput } from './operation';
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
  readonly context: Readonly<Record<string, ModelData>>;
  /** Raw load snapshot after the caller's structural changes. */
  readonly loadSnapshot: ModelValue;
  /** Optional anchors belonging to a full or scoped load. */
  readonly load?: LoadProtection;
  /** Caller writes in step order, including expanded reset targets. */
  readonly writes: readonly Extract<
    SettlementInput,
    { kind: 'write' }
  >['write'][];
  /** Last readable value of a removed item or resulting array extent. */
  readonly arrayResult?: unknown;
  /** A structural edit changed the caller checkpoint independently of its value writes. */
  readonly hasArrayLayout?: boolean;
  /** An inserted position must install supplied data even if the old occupant read equally. */
  readonly installedValue?: boolean;
  /** First supplied field outside the implementation's recursive depth. */
  readonly recursiveInputRefusal?: FieldPath;
}
