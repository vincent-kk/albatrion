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
import { findRoot } from '../../../structures/state/utils/selections/findRoot';
import type { UnsupportedGraph } from '../types/unsupportedGraph';
import {
  operate,
  readLifetimeOriginal,
  readHeldConditions,
  readPlacedContributions,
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
    readings: new Map(),
    sourcePairs: new Map(),
    assembled: new Map(),
    staleSources: new Set(),
    context: undefined,
    isSettling: false,
    interactions: new Map(),
    childLayouts: new Map(),
    inactive: { owners: new Map(), entriesByPath: new Map() },
    refOf: [],
    refGen: [],
    idOf: new Map(),
    departed: [],
    nextRef: compiled.fields.length,
  };
  return {
    get rootRef() {
      return engineState.state ? toOccurrenceRef(engineState.refOf[findRoot(engineState.state)] ?? ROOT_REF) : ROOT_REF;
    },
    get context() {
      return engineState.context;
    },
    operate: (operation: OperationInput): OperationOutcome =>
      operate(engineState, services, operation),
    read: (ref: OccurrenceRef): Reading | undefined => engineState.readings.get(ref),
    readInactiveEntries: (ref: OccurrenceRef): readonly InactiveEntry[] =>
      engineState.inactive.owners.get(ref)?.entries ?? EMPTY_ARRAY,
    readOriginal: (ref: OccurrenceRef): ModelValue =>
      engineState.readings.get(ref)
        ? readLifetimeOriginal(engineState, engineState.state!, ref)
        : undefined,
    readStored: (ref: OccurrenceRef, emptyItem: unknown): unknown =>
      engineState.readings.get(ref)
        ? readStoredItem(engineState.state!, engineState.idOf.get(ref)!, emptyItem)
        : undefined,
    readPlacedContributions: (ref: OccurrenceRef) =>
      readPlacedContributions(engineState, ref),
    readHeldConditions: (ref: OccurrenceRef) =>
      readHeldConditions(engineState, ref),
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
