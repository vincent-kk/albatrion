import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  ModelValue,
} from '@/schema-form/core/engine/processes/settle/structures/contract/types/modelData';

import type {
  FormEngine,
  InactiveEntry,
  InteractionPair,
  OccurrenceRef,
  OperationInput,
  OperationServices,
  Reading,
} from '../../../structures/contract/types/formEngine';
import type {
  FormInput,
  MountServices,
} from '../../../structures/contract/types/formInput';
import type {
  OperationOutcome,
} from '../../../structures/contract/types/operationOutcome';
import { compileFormInput } from './compileFormInput';
import type { EngineState } from '../../../structures/state/types/engineState';
import type { UnsupportedForm } from '../types/unsupportedForm';
import {
  operateForm,
  readLifetimeOriginal,
  readStoredItem,
  refuseCallbackWrite,
  toOccurrenceRef,
} from '../../propagation';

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
    operate: (
      operation: OperationInput,
      operationServices: OperationServices,
    ): OperationOutcome =>
      operateForm(state, services, operation, operationServices),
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
