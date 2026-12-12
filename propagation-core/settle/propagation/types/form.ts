import type { FormLevelState } from './formLevelState';
import type { Graph } from './graph';
import type { Instrument } from './instrument';
import type { OccurrenceTable } from './occurrenceTable';

/**
 * One mounted form: state columns by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them.
 */
export interface Form extends OccurrenceTable, FormLevelState {
  /** The form's graph: the template of instance 0. Kind: instance structure. */
  readonly graph: Graph;
  /** Check counters a differential script reads; undefined in normal use, so no counter is on the path. Kind: instance structure. */
  readonly instrument: Instrument | undefined;
}
