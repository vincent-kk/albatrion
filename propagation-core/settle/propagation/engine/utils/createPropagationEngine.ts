import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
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
import { allocateForm } from '../../operation';
import type { EngineState } from '../../types/engineState';
import type { UnsupportedForm } from '../../types/unsupportedForm';
import { readOriginal } from '../../utils/readings/readOriginal';
import { copyLoadData } from '../../utils/values/copyLoadData';
import { collectOutcome } from './createPropagationEngine/utils/collectOutcome';
import { readStoredItem } from './createPropagationEngine/utils/readStoredItem';
import { readTarget } from './createPropagationEngine/utils/readTarget';
import { runOperation } from './createPropagationEngine/utils/runOperation';
import { toOccurrenceRef } from './createPropagationEngine/utils/toOccurrenceRef';

const CLEAN: InteractionPair = Object.freeze({ isEdited: false, isTouched: false });

/**
 * Create the engine of one form over the propagation core, fed by the contract's `FormInput` only (contract
 * `FormEngine`). The form is compiled now; the mount is the first `operate` (a load of scope `mount`). Every reading, list and
 * root member reflects the last boundary until the next `operate`. The compiled scope has no gate, so every field is live
 * from its arrival on; an item's fields are lifetimes from its arrival to its departure (`EngineState` names the refs).
 * @param input - The form's static input.
 * @param services - The mount's initial context; `initialData` is the form's load data until a load replaces it, so a
 *   first operation that is not a load runs over it (a subtree reset loads it, an item reads its portion).
 * @returns The engine, or the form's first unsupported feature.
 */
export function createPropagationEngine(input: FormInput, services: MountServices): FormEngine | UnsupportedForm {
  const compiled = compileFormInput(input);
  if (typeof compiled === 'string') return { unsupported: compiled };
  const state: EngineState = {
    compiled, form: undefined, readings: [], sourcePairs: [], assembled: [], staleSources: new Set(), context: services.context, interactions: new Map(),
    refOf: [], refGen: [], idOf: [], nextRef: compiled.fields.length,
  };
  return {
    rootRef: toOccurrenceRef(0),
    get rootOutput() { return state.form?.published[0]; },
    get rootSource() { return state.readings[0]?.source; },
    get context() { return state.context; },
    operate(operation: OperationInput, operationServices: OperationServices): OperationOutcome {
      // A reset needs a form state: as the reference interpreter, a reset before any operation throws and changes nothing
      // (the class of the `unsupported` refusal; the engine declares no class for a caller's contract break).
      if (operation.kind === 'reset' && !state.form?.operation) throw new Error('reset: no form state');
      // A first operation that is not a load runs on the state before the first operation, whose load data is the
      // configured snapshot, copied once as a load copies it (product attachRecordSettlement.ts:20-22); a first load mounts.
      if (!state.form && operation.kind !== 'load') {
        state.form = allocateForm(state.compiled.graph, { '@': state.context });
        state.form.loadData = copyLoadData(services.initialData);
      }
      const target = 'target' in operation ? readTarget(state, operation.target) : -1;
      if ('target' in operation && target < 0) return { kind: 'refused', ref: toOccurrenceRef(typeof operation.target === 'number' ? operation.target : 0), path: '' };
      const scope = runOperation(state, operation, operationServices, target);
      return collectOutcome(state, state.form!, scope);
    },
    read: (ref: OccurrenceRef): Reading | undefined => state.readings[ref],
    readInactiveEntries: (): readonly InactiveEntry[] => EMPTY_ARRAY,
    readOriginal: (ref: OccurrenceRef): ModelValue => (state.readings[ref] ? readOriginal(state.form!, state.idOf[ref]) : undefined),
    readStored: (ref: OccurrenceRef, emptyItem: unknown): unknown => (state.readings[ref] ? readStoredItem(state.form!, state.idOf[ref], emptyItem) : undefined),
    setInteraction(ref: OccurrenceRef, patch?: Partial<InteractionPair>): InteractionPair {
      const pair = Object.freeze({ ...(state.interactions.get(ref) ?? CLEAN), ...patch });
      state.interactions.set(ref, pair);
      return pair;
    },
    refuseCallbackWrite: (): boolean => false,
  };
}
