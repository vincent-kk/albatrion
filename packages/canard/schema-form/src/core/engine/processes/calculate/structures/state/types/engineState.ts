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
  /** The reading of each live lifetime at the last boundary, by ref. Kind: rule state. */
  /** Changed child places by owner in the current operation. Kind: operation scratch. */
  readonly childLayouts?: Map<number, Set<number>>;
  /** Published retained entries for a conditional form. Kind: derived projection. */
  readonly inactive?: InactiveState;
  readonly readings: (Reading | undefined)[];
  /** The form context at the last boundary (MODEL 91). Kind: rule state. */
  context: unknown;
  /** Form receiving reports while a departure resolver is running. */
  resolvingState: State | undefined;
  /** Per lifetime ref, the source and extras last read and the stored value they were read from. Kind: de-duplication mark. */
  readonly sourcePairs: (readonly [stored: unknown, source: unknown, extras: Readonly<Record<string, unknown>> | undefined] | undefined)[];
  /** Per lifetime ref of a container at or below an array with an item template, the source assembled from its children (`readAssembledSource`), boxed so an absent source is held too. Kind: de-duplication mark. */
  readonly assembled: (readonly [source: unknown] | undefined)[];
  /** The refs whose assembled source a change below them made stale since it was last assembled (`markSourceAncestors`). Kind: de-duplication mark. */
  readonly staleSources: Set<number>;
  /** The stored interaction pair of each lifetime that has one, by ref (MODEL 383). Kind: rule state. */
  readonly interactions: Map<number, InteractionPair>;
  /** The ref of the lifetime each field occurrence holds, valid while `refGen` equals the occurrence's generation. Kind: instance structure. */
  readonly refOf: OccurrenceRef[];
  /** The occurrence generation (`State.gen`) at which `refOf` was given. Kind: instance structure. */
  readonly refGen: number[];
  /** The occurrence of each lifetime, by ref; -1 if a checkpoint removed its row. Kind: instance structure. */
  readonly idOf: number[];
  /** The next ref an item lifetime receives. Kind: instance structure. */
  nextRef: number;
}
