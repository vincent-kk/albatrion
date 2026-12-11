import type { InteractionPair, Reading } from '../../types/engineContract/formEngine';
import type { CompiledForm } from './compiledForm';
import type { Form } from './form';

/** The state of one mounted form engine behind the contract's `FormEngine`. */
export interface EngineState {
  /** The compiled graph and field facts. Kind: instance structure. */
  readonly compiled: CompiledForm;
  /** The core state; undefined until the mount's load. Kind: instance structure. */
  form: Form | undefined;
  /** The reading of each live field at the last boundary, by occurrence. Kind: rule state. */
  readonly readings: (Reading | undefined)[];
  /** The form context at the last boundary (MODEL 98). Kind: rule state. */
  context: unknown;
  /** Per field occurrence, the source and extras last read and the stored value they were read from. Kind: de-duplication mark. */
  readonly sourcePairs: (readonly [stored: unknown, source: unknown, extras: Readonly<Record<string, unknown>> | undefined] | undefined)[];
  /** The stored interaction pair of each lifetime that has one, by occurrence (MODEL 383). Kind: rule state. */
  readonly interactions: Map<number, InteractionPair>;
}
