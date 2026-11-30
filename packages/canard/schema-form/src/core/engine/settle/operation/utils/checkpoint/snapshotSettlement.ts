import { cloneLite } from '@winglet/common-utils/object';

import type { FormState } from '../../../types/formState';
import type { SettlementState } from '../../../types/settlementState';
import { isModelData } from '../../../utils/readings/isModelData';
import { serializeReadings } from './serializeReadings';

/**
 * Read the complete semantic state after a successful or diagnostic checkpoint.
 * @param state - Mounted semantic records at a public boundary
 * @returns Detached replay data; callable leaves retain their authored identity
 */
export function snapshotSettlement(state: SettlementState): FormState {
  const { blueprint, predicate, baseline, diagnostic, context, nextInstance } =
    state;
  if (!isModelData(blueprint.schema))
    throw Error('Schema cannot be read as acyclic form state');
  const source: FormState = {
    schema: blueprint.schema,
    declarationOrder: state.declarationOrder,
    options: {
      disableAutomaticWrites: state.disableAutomaticWrites,
      unsetOnInactive: state.unsetOnInactive,
    },
    providers: {
      predicate,
      isAtomic: blueprint.isAtomic,
      isTerminal: blueprint.isTerminal,
    },
    resolvers: state.resolvers,
    context,
    loadSnapshot: state.loadSnapshot,
    ...(state.recursiveInputRefusal && {
      recursiveInputRefusal: state.recursiveInputRefusal,
    }),
    sources: [...state.sources.values()].sort((left, right) =>
      left.slot < right.slot ? -1 : Number(left.slot !== right.slot),
    ),
    nextInstance,
    retired: [...state.retired]
      .sort(([left], [right]) => left - right)
      .map(([instance, path]) => ({ instance, path })),
    memory: [...state.memory]
      .sort(([left], [right]) => left - right)
      .map(([instance, value]) => ({
        instance,
        value,
      })),
    baseline: serializeReadings(baseline),
    ...(diagnostic && { diagnostic: serializeReadings(diagnostic) }),
  };
  return cloneLite(source);
}
