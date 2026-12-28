import type { Graph } from '../../graph/types/graph';
import type { InputRecord } from './inputRecord';
import type { Instrument } from './instrument';
import type { OccurrenceTable } from './occurrenceTable';
import type { SharedState } from './sharedState';

/**
 * One mounted form: state columns by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them.
 */
export interface State extends OccurrenceTable, SharedState, InputRecord {
  /** The form's graph: the template of instance 0. Kind: instance structure. */
  readonly graph: Graph;
  /** Depth of the deepest field that may show: a bound where the form refers to itself, none where its fields are counted already. Kind: instance structure. */
  readonly depthLimit: number;
  /** The root's compiled source journal and notification path. */
  readonly markSource: NonNullable<Graph['markSource']>;
  /** Check counters a differential script reads; undefined in normal use, so no counter is on the path. Kind: instance structure. */
  readonly instrument: Instrument | undefined;
}
