import { cloneLite } from '@winglet/common-utils/object';

import type { SettlementState } from '../../../types/settlementState';
import { serializeReadings } from './serializeReadings';

/**
 * Copy the complete semantic state of a settlement at a public boundary.
 * Equal states behave equally: two mounts given the same inputs copy equal here.
 * @param state - Mounted semantic records after a commit or diagnostic publication
 * @returns Detached canonical replay data; sources by slot, retired references and
 * memory by instance, endpoints through {@link serializeReadings}; callable leaves
 * keep their authored identity
 */
export const snapshotFormState = (state: SettlementState) => {
  const { blueprint, predicate, baseline, diagnostic, context } = state;
  return cloneLite({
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
    nextInstance: state.nextInstance,
    retired: [...state.retired]
      .sort(([left], [right]) => left - right)
      .map(([instance, path]) => ({ instance, path })),
    memory: [...state.memory]
      .sort(([left], [right]) => left - right)
      .map(([instance, value]) => ({ instance, value })),
    baseline: serializeReadings(baseline),
    ...(diagnostic && { diagnostic: serializeReadings(diagnostic) }),
  });
};
