import type { InteractionPair, OccurrenceRef, Reading } from '../../contract/types/calculator';
import type { CompiledGraph } from '../../graph/types/compiledGraph';
import type { InactiveState } from './inactiveState';
import type { MountServices } from '../../contract/types/graphInput';
import type { State } from './state';

/**
 * The state of one mounted form engine behind the contract's `Calculator`. A lifetime's ref is its occurrence id for a
 * field's first lifetime in the form's own graph and a fresh number from `nextRef` on later admissions and in item
 * instances. The ref ends when liveness ends or its occurrence range is reused.
 */
export interface EngineState {
  /** The compiled graph and field facts. Kind: instance structure. */
  readonly compiled: CompiledGraph;
  /** The core state; undefined until the mount's load. Kind: instance structure. */
  state: State | undefined;
  /** The validator condition service supplied at mount. */
  readonly guard?: MountServices['guard'];
  /** Whether an input is being computed, so any write that arrives comes from a function the form called. Kind: operation scratch. */
  isSettling: boolean;
  /** Changed child places by owner in the current operation. Kind: operation scratch. */
  readonly childLayouts: Map<number, Set<number>>;
  /** Published values of the fields that do not show. Kind: derived projection. */
  readonly inactive: InactiveState;
  /** The reading of each live lifetime at the last boundary, by ref. Kind: rule state. */
  readonly readings: Map<number, Reading>;
  /** The form context at the last boundary. Kind: rule state. */
  context: unknown;
  /** Per lifetime ref, the source and extras last read and the stored value they were read from. Kind: de-duplication mark. */
  readonly sourcePairs: Map<number, readonly [stored: unknown, source: unknown, extras: Readonly<Record<string, unknown>> | undefined]>;
  /** Per lifetime ref of a container at or below an array with an item template, the source assembled from its children (`readAssembledSource`), boxed so an absent source is held too. Kind: de-duplication mark. */
  readonly assembled: Map<number, readonly [source: unknown]>;
  /** The refs whose assembled source a change below them made stale since it was last assembled (`markSourceAncestors`). Kind: de-duplication mark. */
  readonly staleSources: Set<number>;
  /** The stored interaction pair of each lifetime that has one, by ref. Kind: rule state. */
  readonly interactions: Map<number, InteractionPair>;
  /** The ref of the lifetime each field occurrence holds, valid while `refGen` equals the occurrence's generation. Kind: instance structure. */
  readonly refOf: OccurrenceRef[];
  /** The occurrence generation (`State.generation`) at which `refOf` was given. Kind: instance structure. */
  readonly refGen: number[];
  /** The occurrence of each lifetime, by ref. Kind: instance structure. */
  readonly idOf: Map<number, number>;
  /** Lifetimes the last operation ended, whose occurrence is still read while their end is published. Kind: operation scratch. */
  readonly departed: number[];
  /** The next ref an item lifetime receives. Kind: instance structure. */
  nextRef: number;
}
