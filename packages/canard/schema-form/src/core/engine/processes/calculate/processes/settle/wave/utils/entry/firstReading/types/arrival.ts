import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';

/** An instance the input brought to an address, with the one that stood there. */
export interface Arrival {
  /** The instance of a row, of the fields below a recursive property, or the one an object that arrives lies in. */
  readonly map: InstanceMap;
  /** The instance that stood there before the input; undefined where nothing did, or one of another template. */
  readonly former: InstanceMap | undefined;
}
