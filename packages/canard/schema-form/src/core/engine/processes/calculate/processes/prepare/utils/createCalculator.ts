import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  ModelValue,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type {
  Calculator,
  InactiveEntry,
  InteractionPair,
  OccurrenceRef,
  OperationInput,
  OperationServices,
  Reading,
} from '../../../structures/contract/types/calculator';
import type {
  GraphInput,
  MountServices,
} from '../../../structures/contract/types/graphInput';
import type {
  OperationOutcome,
} from '../../../structures/contract/types/operationOutcome';
import { compileGraph } from './compileGraph';
import type { EngineState } from '../../../structures/state/types/engineState';
import type { UnsupportedGraph } from '../types/unsupportedGraph';
import {
  operate,
  readLifetimeOriginal,
  readStoredItem,
  refuseCallbackWrite,
  toOccurrenceRef,
} from '../../settle';

const ROOT_REF = toOccurrenceRef(0);

const CLEAN: InteractionPair = Object.freeze({
  isEdited: false,
  isTouched: false,
});

/**
 * Create the calculator of one root from its `GraphInput` alone (contract `Calculator`). The graph is compiled now; the mount is the first `operate` (a load of scope `mount`). Every reading, list and
 * root member reflects the last boundary until the next `operate`. Conditional fields receive separate refs on
 * successive admissions, with kept inactive entries published through their live owners.
 * @param input - The static graph input of one blueprint.
 * @param services - The mount's initial context; `initialData` is the form's load data until a load replaces it, so a
 *   first operation that is not a load runs over it (a subtree reset loads it, an item reads its portion).
 * @returns The calculator, or the first feature it cannot serve.
 */
export function createCalculator(
  input: GraphInput,
  services: MountServices,
): Calculator | UnsupportedGraph {
  const compiled = compileGraph(input);
  if (typeof compiled === 'string') return { unsupported: compiled };
  const engineState: EngineState = {
    compiled,
    state: undefined,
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
    resolvingState: undefined,
  };
  return {
    get rootRef() {
      return engineState.refOf[0] ?? ROOT_REF;
    },
    get rootOutput() {
      return engineState.readings[engineState.refOf[0] ?? ROOT_REF]?.output;
    },
    get rootSource() {
      return engineState.readings[engineState.refOf[0] ?? ROOT_REF]?.source;
    },
    get context() {
      return engineState.context;
    },
    operate: (
      operation: OperationInput,
      operationServices: OperationServices,
    ): OperationOutcome =>
      operate(engineState, services, operation, operationServices),
    read: (ref: OccurrenceRef): Reading | undefined => engineState.readings[ref],
    readInactiveEntries: (ref: OccurrenceRef): readonly InactiveEntry[] =>
      engineState.inactive?.owners.get(ref)?.entries ?? EMPTY_ARRAY,
    readOriginal: (ref: OccurrenceRef): ModelValue =>
      engineState.readings[ref]
        ? readLifetimeOriginal(engineState, engineState.state!, ref)
        : undefined,
    readStored: (ref: OccurrenceRef, emptyItem: unknown): unknown =>
      engineState.readings[ref] && engineState.idOf[ref] >= 0
        ? readStoredItem(engineState.state!, engineState.idOf[ref], emptyItem)
        : undefined,
    setInteraction(
      ref: OccurrenceRef,
      patch?: Partial<InteractionPair>,
    ): InteractionPair {
      const pair = Object.freeze({
        ...(engineState.interactions.get(ref) ?? CLEAN),
        ...patch,
      });
      engineState.interactions.set(ref, pair);
      return pair;
    },
    refuseCallbackWrite: (path: string): boolean =>
      refuseCallbackWrite(engineState, path),
  };
}
