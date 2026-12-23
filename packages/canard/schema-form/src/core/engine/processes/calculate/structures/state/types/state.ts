import type { Report } from '../../contract/types/operationOutcome';
import type { SharedState } from './sharedState';
import type { Graph } from '../../graph/types/graph';
import type { Instrument } from './instrument';
import type { InjectionState } from './injectionState';
import type { OccurrenceTable } from './occurrenceTable';

/** A source of deferred reports that is read when the settlement ends. */
export type ReportSource = 'failure' | 'injection' | 'recursive';

/**
 * One mounted form: state columns by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them.
 */
export interface State extends OccurrenceTable, SharedState {
  /** Sources with pending reports at this boundary, allocated on the first report. */
  reportSources: Set<ReportSource> | undefined;
  /** Caller reports in invocation order. */
  inputReports: Report[] | undefined;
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
