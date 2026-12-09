import type { InstanceId } from '../../../../settle/types/address';
import type { SolveInput } from '../../../../settle/types/solve';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { FrozenView } from './frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import type { ProductView } from './fullWalkProbe';
import type { FlagFacts } from './readFlagFacts';

/** Every member judge W compares, in a form where each member is plain data. */
export interface ViewSnapshot {
  /** Live readings in the directory's order. */
  fields: [InstanceId, FieldReading][];
  injects: unknown[];
  resetInteraction: unknown[];
  lineageAdvances: unknown[];
  nextInstance: InstanceId;
  derivedAdvance: unknown[];
  /** Flag evaluations of the Solve, compared by `compareFlagFacts` rather than by content. */
  flagFacts: FlagFacts;
  terminalSources: [string, unknown][] | undefined;
  strategyOpenings: unknown[] | undefined;
  loadProtection: unknown;
  loadTypes: [string, unknown][] | undefined;
  loadStrategies: [string, unknown][] | undefined;
  defaultPlaces: unknown;
  latentDefaultPlaces: unknown;
  defaultDependencies: unknown;
  /** Answers of `instancesByPath.get`, by pointer. */
  instancesByPath: Record<string, InstanceId | undefined>;
  /** Answers of `instancesBySlot.get`, by slot. */
  instancesBySlot: Record<string, InstanceId | undefined>;
}

/** The members of a snapshot, each compared on its own. */
export const SNAPSHOT_MEMBERS = [
  'fields',
  'injects',
  'resetInteraction',
  'lineageAdvances',
  'nextInstance',
  'derivedAdvance',
  'flagFacts',
  'terminalSources',
  'strategyOpenings',
  'loadProtection',
  'loadTypes',
  'loadStrategies',
  'defaultPlaces',
  'latentDefaultPlaces',
  'defaultDependencies',
  'instancesByPath',
  'instancesBySlot',
] as const satisfies readonly (keyof ViewSnapshot)[];

/** Addresses at which both walks' keyed readers are asked. */
export interface SnapshotAddresses {
  readonly pointers: readonly string[];
  readonly slots: readonly string[];
}

/**
 * The pointers and slots both walks are asked about: every pointer the frozen walk indexed (the
 * product's path lookup is a read with no keys), every slot of the input sources, of either walk's
 * readings and of the frozen directory.
 * @param input - The Solve's input
 * @param product - The product walk's result
 * @param frozen - The frozen walk's result
 * @returns Sorted, distinct addresses
 */
export function readSnapshotAddresses(
  input: SolveInput,
  product: ProductView,
  frozen: FrozenView,
): SnapshotAddresses {
  const pointers = new Set(frozen.instancesByPath.keys());
  const slots = new Set([...input.sources.keys(), ...frozen.instancesBySlot.slots()]);
  for (const fields of [product.view.fields, frozen.view.fields])
    for (const [, { slot }] of fields) if (slot !== undefined) slots.add(slot);
  return { pointers: [...pointers].sort(), slots: [...slots].sort() };
}

/**
 * Read one walk's result as a snapshot.
 * @param result - The product's or the frozen walk's result
 * @param addresses - Pointers and slots at which the keyed readers are asked
 * @param flagFacts - The walk's flag evaluations as facts: the product's from its Solve's outcomes,
 * the frozen walk's from its own evaluator
 * @returns The snapshot; the default getters are read, which runs their lazy collection
 */
export function readViewSnapshot(
  result: ProductView | FrozenView,
  addresses: SnapshotAddresses,
  flagFacts: FlagFacts,
): ViewSnapshot {
  const { view } = result;
  return {
    fields: [...view.fields],
    injects: [...view.injects],
    resetInteraction: [...view.resetInteraction],
    lineageAdvances: [...result.lineageAdvances],
    nextInstance: result.nextInstance,
    derivedAdvance: [...result.derivedAdvance],
    flagFacts,
    terminalSources: view.terminalSources && [...view.terminalSources],
    strategyOpenings: view.strategyOpenings && [...view.strategyOpenings],
    loadProtection: view.loadProtection,
    loadTypes: view.loadTypes && [...view.loadTypes],
    loadStrategies: view.loadStrategies && [...view.loadStrategies],
    defaultPlaces: view.defaultPlaces,
    latentDefaultPlaces: view.latentDefaultPlaces,
    defaultDependencies: view.defaultDependencies,
    instancesByPath: Object.fromEntries(
      addresses.pointers.map((pointer) => [pointer, result.instancesByPath.get(pointer)]),
    ),
    instancesBySlot: Object.fromEntries(
      addresses.slots.map((slot) => [slot, result.instancesBySlot.get(slot)]),
    ),
  };
}
