import type { Calculator } from '../../structures/contract/types/calculator';
import {
  ARRAY,
  LEAF,
  OBJECT,
  VIRTUAL,
} from '../../structures/graph/constants/occurrenceKinds';
import { readEngineState } from './engineObservers';

/** The kinds of the occurrences that are fields; the others are conditions, flags and cells. */
const FIELD_KINDS: readonly number[] = [OBJECT, LEAF, ARRAY, VIRTUAL];

/** What the engine remembers at one address: the facts a formula or a condition last read. */
export interface FieldMemory {
  readonly value: {
    /** Present on a field whose formula has read its inputs. */
    readonly derivedKey?: { readonly inputs: readonly unknown[] };
    /** The facts of the last decision of a condition or a flag. */
    readonly decision?: readonly unknown[];
  };
}

/**
 * List what the rules of a form last observed, in the order of the layout.
 * @param engine - The engine after its operation.
 * @returns One entry per address with an observation.
 */
export function readFieldMemory(engine: Calculator): FieldMemory[] {
  const { state } = readEngineState(engine);
  if (!state) return [];
  const memory: FieldMemory[] = [];
  for (let id = 0; id < state.kind.length; id++) {
    const facts = state.slot[id] === id ? state.key[id] : undefined;
    if (!facts) continue;
    const local = state.local[id];
    const { selectedRules } = state.template[id];
    if (!FIELD_KINDS.includes(state.kind[id]))
      memory.push({ value: { decision: facts } });
    // A selected formula leads its facts with the selected expression.
    else if (selectedRules?.has(local))
      memory.push({ value: { derivedKey: { inputs: facts.slice(1) } } });
    else memory.push({ value: { derivedKey: { inputs: facts } } });
  }
  return memory;
}
