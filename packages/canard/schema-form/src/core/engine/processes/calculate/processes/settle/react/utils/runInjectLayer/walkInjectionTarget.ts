import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { ReactionPath } from '../../../../../structures/state/types/reactionLineage';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { relive } from '../../../utils/presence/relive';
import { extendInjectionArray } from './extendInjectionArray';

/**
 * Resolve a validated address in the current working sources, optionally supplying future positions.
 * @param state - The working state.
 * @param path - The typed target from fixed-route validation.
 * @param supply - Whether to allocate missing member positions.
 * @returns The occurrence, or undefined for a missing position or a protected loaded extent.
 */
export function walkInjectionTarget(state: State, path: ReactionPath, supply: boolean): number | undefined {
  let id = 0;
  for (const step of path) {
    if (state.loading && state.protectedSlots.has(state.slot[id])) return undefined;
    const route = typeof step === 'number' ? ARRAY : OBJECT;
    if (state.kind[id] !== route && supply) {
      if (state.loading && state.injections!.loadedContainers.has(id)) return undefined;
      state.installValue[id](state, id, route === ARRAY ? [] : {}, true);
    }
    if (typeof step === 'number') {
      const initial = state.injections!.loadedContainers.get(id);
      if (Array.isArray(initial) && step >= Math.max(initial.length, state.template[id].prefix[state.local[id]]?.length ?? 0)) return undefined;
      if (supply) extendInjectionArray(state, id, step);
      const member = state.items[id]?.[step];
      if (member === undefined) return undefined;
      id = member;
    } else {
      if (supply && state.graph.hasRecursiveLayout && expandPropertyRegion(state, id, {})) {
        const bound = state.instanceMap[id];
        for (const child of state.template[id].children[state.local[id]]) relive(state, bound[child]);
      }
      const child = state.template[id].childByKey[state.local[id]]?.get(step)?.[0];
      if (child === undefined) return undefined;
      id = state.instanceMap[id][child];
    }
  }
  return id;
}
