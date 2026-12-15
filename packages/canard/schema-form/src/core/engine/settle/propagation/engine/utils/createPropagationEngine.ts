import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  OPERATION_KIND_ARRAY,
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/settle/constants/operation';

import type {
  FormEngine,
  InactiveEntry,
  InteractionPair,
  OccurrenceRef,
  OperationInput,
  OperationServices,
  Reading,
} from '../../../types/engineContract/formEngine';
import type {
  FormInput,
  MountServices,
} from '../../../types/engineContract/formInput';
import type { OperationOutcome } from '../../../types/engineContract/operationOutcome';
import { compileFormInput } from '../../graph';
import { allocateForm } from '../../operation';
import type { EngineState } from '../../types/engineState';
import type { UnsupportedForm } from '../../types/unsupportedForm';
import { copyLoadData } from '../../utils/values/copyLoadData';
import { OPERATION_INPUT_TARGET_KEY } from '../constants/operationScope';
import { collectOutcome } from './createPropagationEngine/utils/collectOutcome';
import { readLifetimeOriginal } from './createPropagationEngine/utils/lifetimes/readLifetimeOriginal';
import { readStoredItem } from './createPropagationEngine/utils/readStoredItem';
import { readTarget } from './createPropagationEngine/utils/readTarget';
import { refuseCallbackWrite } from './createPropagationEngine/utils/refuseCallbackWrite';
import { collectDepartureCallbacks } from './createPropagationEngine/utils/resolvers/collectDepartureCallbacks';
import { restoreRecursiveCheckpoint } from './createPropagationEngine/utils/restoreRecursiveCheckpoint';
import { runOperation } from './createPropagationEngine/utils/runOperation';
import { toOccurrenceRef } from './createPropagationEngine/utils/toOccurrenceRef';

const ROOT_REF = toOccurrenceRef(0);

const CLEAN: InteractionPair = Object.freeze({
  isEdited: false,
  isTouched: false,
});

/**
 * Create the engine of one form over the propagation core, fed by the contract's `FormInput` only (contract
 * `FormEngine`). The form is compiled now; the mount is the first `operate` (a load of scope `mount`). Every reading, list and
 * root member reflects the last boundary until the next `operate`. Conditional fields receive separate refs on
 * successive admissions, with kept inactive entries published through their live owners.
 * @param input - The form's static input.
 * @param services - The mount's initial context; `initialData` is the form's load data until a load replaces it, so a
 *   first operation that is not a load runs over it (a subtree reset loads it, an item reads its portion).
 * @returns The engine, or the form's first unsupported feature.
 */
export function createPropagationEngine(
  input: FormInput,
  services: MountServices,
): FormEngine | UnsupportedForm {
  const compiled = compileFormInput(input);
  if (typeof compiled === 'string') return { unsupported: compiled };
  const state: EngineState = {
    compiled,
    form: undefined,
    guard: services.guard,
    readings: [],
    sourcePairs: [],
    assembled: [],
    staleSources: new Set(),
    context: undefined,
    interactions: new Map(),
    childLayouts:
      compiled.graph.contractGates || compiled.graph.hasSourceDependentLayout
        ? new Map()
        : undefined,
    inactive: compiled.graph.contractGates
      ? { owners: new Map(), entriesByPath: new Map() }
      : undefined,
    refOf: [],
    refGen: [],
    idOf: [],
    nextRef: compiled.fields.length,
    resolvingForm: undefined,
  };
  return {
    get rootRef() {
      return state.refOf[0] ?? ROOT_REF;
    },
    get rootOutput() {
      return state.readings[state.refOf[0] ?? ROOT_REF]?.output;
    },
    get rootSource() {
      return state.readings[state.refOf[0] ?? ROOT_REF]?.source;
    },
    get context() {
      return state.context;
    },
    operate(
      operation: OperationInput,
      operationServices: OperationServices,
    ): OperationOutcome {
      // A reset needs a form state: as the reference interpreter, a reset before any operation throws and changes nothing
      // (the class of the `unsupported` refusal; the engine declares no class for a caller's contract break).
      if (operation.kind === OPERATION_KIND_RESET && !state.form?.operation)
        throw new Error('reset: no form state');
      // A first operation allocates the form with the runtime's current context and configured load data (product
      // attachRecordSettlement.ts:20-22); a first load mounts through `mountForm`, any other kind allocates here.
      if (!state.form) {
        state.context = services.readContext
          ? services.readContext()
          : services.context;
        if (operation.kind !== OPERATION_KIND_LOAD) {
          state.form = allocateForm(
            state.compiled.graph,
            { [$.Context]: state.context },
            undefined,
            state.guard,
          );
          state.form.loadData = copyLoadData(services.initialData);
        }
      }
      if (state.form?.firstSolveCheckpoint) restoreRecursiveCheckpoint(state);
      const target =
        OPERATION_INPUT_TARGET_KEY in operation
          ? readTarget(state, operation.target, operation.kind === OPERATION_KIND_ARRAY)
          : -1;
      if (OPERATION_INPUT_TARGET_KEY in operation && target < 0)
        return {
          kind: 'refused',
          ref: toOccurrenceRef(
            typeof operation.target === 'number' ? operation.target : 0,
          ),
          path: $.Root,
        };
      const form = state.form;
      if (form && operationServices.resolvers.length)
        form.departureCallbacks = collectDepartureCallbacks(
          state,
          form,
          operationServices.resolvers,
        );
      let scope;
      try {
        scope = runOperation(state, operation, operationServices, target);
      } finally {
        if (form) form.departureCallbacks = undefined;
      }
      const outcome = collectOutcome(state, state.form!, scope);
      if (state.form!.previousOriginals)
        state.form!.previousOriginals = undefined;
      state.form!.injections = undefined;
      return outcome;
    },
    read: (ref: OccurrenceRef): Reading | undefined => state.readings[ref],
    readInactiveEntries: (ref: OccurrenceRef): readonly InactiveEntry[] =>
      state.inactive?.owners.get(ref)?.entries ?? EMPTY_ARRAY,
    readOriginal: (ref: OccurrenceRef): ModelValue =>
      state.readings[ref]
        ? readLifetimeOriginal(state, state.form!, ref)
        : undefined,
    readStored: (ref: OccurrenceRef, emptyItem: unknown): unknown =>
      state.readings[ref] && state.idOf[ref] >= 0
        ? readStoredItem(state.form!, state.idOf[ref], emptyItem)
        : undefined,
    setInteraction(
      ref: OccurrenceRef,
      patch?: Partial<InteractionPair>,
    ): InteractionPair {
      const pair = Object.freeze({
        ...(state.interactions.get(ref) ?? CLEAN),
        ...patch,
      });
      state.interactions.set(ref, pair);
      return pair;
    },
    refuseCallbackWrite: (path: string): boolean =>
      refuseCallbackWrite(state, path),
  };
}
