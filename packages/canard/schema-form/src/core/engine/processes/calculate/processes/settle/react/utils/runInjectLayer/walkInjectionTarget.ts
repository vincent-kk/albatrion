import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import type { ReactionPath } from '../../../../../structures/state/types/reactionLineage';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { relive } from '../../../utils/presence/relive';
import { extendInjectionArray } from './extendInjectionArray';

/**
 * Resolve a validated address in the current working sources, optionally supplying future positions.
 * @param form - The working form.
 * @param path - The typed target from fixed-route validation.
 * @param supply - Whether to allocate missing member positions.
 * @returns The occurrence, or undefined for a missing position or a protected loaded extent.
 */
export function walkInjectionTarget(form: Form, path: ReactionPath, supply: boolean): number | undefined {
  let id = 0;
  for (const step of path) {
    if (form.loading && form.protectedSlots.has(form.slot[id])) return undefined;
    const route = typeof step === 'number' ? ARRAY : OBJECT;
    if (form.kind[id] !== route && supply) {
      if (form.loading && form.injections!.loadedContainers.has(id)) return undefined;
      form.installValue[id](form, id, route === ARRAY ? [] : {}, true);
    }
    if (typeof step === 'number') {
      const initial = form.injections!.loadedContainers.get(id);
      if (Array.isArray(initial) && step >= Math.max(initial.length, form.template[id].prefix[form.local[id]]?.length ?? 0)) return undefined;
      if (supply) extendInjectionArray(form, id, step);
      const member = form.items[id]?.[step];
      if (member === undefined) return undefined;
      id = member;
    } else {
      if (supply && form.graph.hasRecursiveLayout && expandPropertyRegion(form, id, {})) {
        const bound = form.instanceMap[id];
        for (const child of form.template[id].children[form.local[id]]) relive(form, bound[child]);
      }
      const child = form.template[id].childByKey[form.local[id]]?.get(step)?.[0];
      if (child === undefined) return undefined;
      id = form.instanceMap[id][child];
    }
  }
  return id;
}
