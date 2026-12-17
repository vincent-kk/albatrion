import type { Report } from '../../contract/types/operationOutcome';
import type { FormLevelState } from './formLevelState';
import type { Graph } from '../../graph/types/graph';
import type { Instrument } from './instrument';
import type { InjectionState } from './injectionState';
import type { OccurrenceTable } from './occurrenceTable';

/** A source of deferred reports that is read after checkpoint selection. */
export type ReportSource = 'failure' | 'injection' | 'recursive' | 'budget';

/**
 * One mounted form: state columns by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them.
 */
export interface Form extends OccurrenceTable, FormLevelState {
  /** Sources with pending reports at this boundary, allocated on the first report. */
  reportSources: Set<ReportSource> | undefined;
  /** Caller and departure callback reports in invocation order. */
  inputReports: Report[] | undefined;
  /** Container readings withheld from the next Solve when a diagnostic view is published. */
  diagnosticOutputs: Map<number, unknown> | undefined;
  /** Caller checkpoint beneath the diagnostic recursive layout of a failed first Solve. */
  firstSolveCheckpoint: { mark: number; length: number; flips: number; arrays: readonly number[] } | undefined;
  /** Layout owners restored before the next input, awaiting lifetime comparison with the diagnostic view. */
  restoredArrays: readonly number[] | undefined;
  /** First supplied field beyond the recursive depth boundary, cleared on operation entry. */
  recursiveInputRefusal: Extract<Report, { kind: 'recursiveShape' }> | undefined;
  /** Per-operation state of a form with fixed-route injection declarations. */
  injections: InjectionState | undefined;
  /** The form's graph: the template of instance 0. Kind: instance structure. */
  readonly graph: Graph;
  /** The root's compiled source journal and notification path. */
  readonly markSource: NonNullable<Graph['markSource']>;
  /** Check counters a differential script reads; undefined in normal use, so no counter is on the path. Kind: instance structure. */
  readonly instrument: Instrument | undefined;
}
