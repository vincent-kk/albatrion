import type { Action } from '../../../../differential-probe/types';
import type { ClearedInteractionFields } from '../../../../fixtures/readClearedInteractionPaths';
import type { FormContext, Schema } from '../../../types';

/** Public construction or opt-in construction for the same history. */
export type StrategyMode = 'public' | 'selected';

/** Published settlement channels needed to observe predicate clears. */
export interface PublishedInteractionOutcome {
  /** Lifetimes cleared by a predicate in this publication. */
  readonly clearedInteractions: readonly number[];
  /** Live fields at the endpoint of the same publication. */
  readonly published: { readonly fields: ClearedInteractionFields<number> };
}

/** Compare the whole effective schema at an address or only its terminal annotation. */
export type StrategyMetadataPath =
  | string
  | { readonly terminalOptionAt: string };

/** An authored history played through independent mounted forms. */
export interface StrategyHistory {
  /** Case identifier shared with the exact-difference ledger. */
  readonly name: string;
  /** Schema shared by the engine and the reference. */
  readonly schema: Schema;
  /** Supplied load data, including rejected portions. */
  readonly data: unknown;
  /** Initial expression context, when the form requires one. */
  readonly context?: FormContext;
  /** Addressed operations and delivery boundaries after the initial load. */
  readonly operations: readonly StrategyOperation[];
  /** Number of expected load, member, and outer-batch reading comparisons. */
  readonly boundaries: number;
  /** Effective schema observations to compare at live addresses. */
  readonly metadataPaths?: readonly StrategyMetadataPath[];
  /** Ordered, drained handler arguments for forms with instrumented authored callbacks. */
  readonly takeCalls?: () => readonly StrategyHandlerCall[];
}

/** Values a consumer can observe at one authored handler call. */
export interface StrategyHandlerCall {
  /** Active occurrence receiving the callback. */
  readonly dataPath: string;
  /** Selected schema location supplied with the call. */
  readonly schemaPath: string;
  /** Published handler input. */
  readonly value: unknown;
  /** Published reading of the field's parent. */
  readonly parentValue: unknown;
  /** Published reading of the whole form. */
  readonly rootValue: unknown;
}

/** A public operation, or an outer batch with every member observed. */
export type StrategyOperation =
  | Action
  | { kind: 'batch'; writes: readonly Action[] };

/** A typed row of observations at one occurrence and operation. */
export type StrategyObservations = ReadonlyMap<
  string,
  Readonly<Record<string, unknown>>
>;

/** One discrepant observation, encoded without dropping undefined or array holes. */
export interface StrategyDifference {
  /** Stable case identifier in the authored workload. */
  readonly form: string;
  /** Operation and phase, including a batch member index when applicable. */
  readonly operation: string;
  /** JSON pointer, empty for form-wide observations. */
  readonly path: string;
  /** One comparable channel at that address. */
  readonly channel: string;
  /** Reading from production. */
  readonly engine: string;
  /** Reading from the executable model. */
  readonly reference: string;
}

/** Migration entries and their removal checkpoints. */
export type StrategyLedgerEntry = StrategyDifference & {
  /** Suite responsible for replaying this form. */
  readonly suite: string;
  /** Design slice that resolves the observed difference. */
  readonly closingSlice: string;
};
