import type { InteractionPair, OccurrenceRef, Reading } from '../../types/engineContract/formEngine';
import type { CompiledForm } from './compiledForm';
import type { Form } from './form';

/**
 * The state of one mounted form engine behind the contract's `FormEngine`. A lifetime's ref is its occurrence id for a
 * field of the form's own graph (that occurrence lives as long as the form) and a fresh number from `nextRef` for an
 * item instance's field, whose occurrence range the core reuses (`Form.gen` grows then), so a ref is never reused.
 */
export interface EngineState {
  /** The compiled graph and field facts. Kind: instance structure. */
  readonly compiled: CompiledForm;
  /** The core state; undefined until the mount's load. Kind: instance structure. */
  form: Form | undefined;
  /** The reading of each live lifetime at the last boundary, by ref. Kind: rule state. */
  readonly readings: (Reading | undefined)[];
  /** The form context at the last boundary (MODEL 91). Kind: rule state. */
  context: unknown;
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
  /** The occurrence generation (`Form.gen`) at which `refOf` was given. Kind: instance structure. */
  readonly refGen: number[];
  /** The occurrence of each lifetime, by ref; stale once the lifetime ended. Kind: instance structure. */
  readonly idOf: number[];
  /** The next ref an item lifetime receives. Kind: instance structure. */
  nextRef: number;
}
