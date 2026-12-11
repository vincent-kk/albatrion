import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  FormEngine,
  InactiveEntry,
  InteractionPair,
  OccurrenceRef,
  OperationInput,

  OperationServices,
  Reading,
} from '../../../types/engineContract/formEngine';
import type { FormInput, MountServices } from '../../../types/engineContract/formInput';
import type { OperationOutcome } from '../../../types/engineContract/operationOutcome';
import { compileFormInput } from '../../graph';
import type { EngineState } from '../../types/engineState';
import type { UnsupportedForm } from '../../types/unsupportedForm';
import { collectSource } from '../../utils/readings/collectSource';
import { readOriginal } from '../../utils/readings/readOriginal';
import { collectOutcome } from './createPropagationEngine/utils/collectOutcome';
import { readTarget } from './createPropagationEngine/utils/readTarget';
import { runOperation } from './createPropagationEngine/utils/runOperation';
import { toOccurrenceRef } from './createPropagationEngine/utils/toOccurrenceRef';

const CLEAN: InteractionPair = Object.freeze({ isEdited: false, isTouched: false });

/**
 * Create the engine of one form over the propagation core, fed by the contract's `FormInput` only (plan-3 sections 2
 * and 4). The form is compiled now; the mount is the first `operate` (a load of scope `mount`). Every reading, list and
 * root member reflects the last boundary until the next `operate`. Plain forms have no gate and no array, so every
 * field is live from the mount on and lifetimes are the compiled occurrences.
 * @param input - The form's static input.
 * @param services - The mount's initial context (`initialData` is the mount operation's value).
 * @returns The engine, or the form's first unsupported feature.
 */
export function createPropagationEngine(input: FormInput, services: MountServices): FormEngine | UnsupportedForm {
  const compiled = compileFormInput(input);
  if (typeof compiled === 'string') return { unsupported: compiled };
  const state: EngineState = { compiled, form: undefined, readings: [], sourcePairs: [], context: services.context, interactions: new Map() };
  return {
    rootRef: toOccurrenceRef(0),
    get rootOutput() { return state.form?.published[0]; },
    get rootSource() { return state.readings[0]?.source; },
    get context() { return state.context; },
    operate(operation: OperationInput, operationServices: OperationServices): OperationOutcome {
      const target = 'target' in operation ? readTarget(state, operation.target) : -1;
      if ('target' in operation && target < 0) return { kind: 'refused', ref: toOccurrenceRef(typeof operation.target === 'number' ? operation.target : 0), path: '' };
      const scope = runOperation(state, operation, operationServices, target);
      return collectOutcome(state, state.form!, scope);
    },
    read: (ref: OccurrenceRef): Reading | undefined => state.readings[ref],
    readInactiveEntries: (): readonly InactiveEntry[] => EMPTY_ARRAY,
    readOriginal: (ref: OccurrenceRef): unknown => state.form && readOriginal(state.form, ref),
    readStored: (ref: OccurrenceRef): unknown => state.form && collectSource(state.form, ref),
    setInteraction(ref: OccurrenceRef, patch?: Partial<InteractionPair>): InteractionPair {
      const pair = Object.freeze({ ...(state.interactions.get(ref) ?? CLEAN), ...patch });
      state.interactions.set(ref, pair);
      return pair;
    },
    refuseCallbackWrite: (): boolean => false,
  };
}
