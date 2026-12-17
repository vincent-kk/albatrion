import type { Form } from '../../../../../../../structures/state/types/form';

/**
 * Follow the selected and fixed gates with a dependency on the sought reading or default (MODEL 253).
 * @param form - The active layout and its bound conditions.
 * @param stack - The search stack, allocated lazily when the first dependency is found.
 * @param field - The occurrence whose reading or default is sought.
 * @param includeDefault - Whether the field's own default choice is part of the search.
 * @returns The stack, or null when no gates were found and no stack was supplied.
 */
export function pushGates(form: Form, stack: number[] | null, field: number, includeDefault = false): number[] | null {
  let id = field;
  while (id >= 0) {
    const graph = form.template[id];
    const plan = graph.waitingGates?.get(form.local[id]);
    const gates = id === field && includeDefault ? plan?.withDefault : plan?.read;
    const map = form.instanceMap[id];
    if (gates) for (const gate of gates) (stack ??= []).push(map[gate]);
    if (!graph.hasOuterWaitingGates || form.parent[id] < 0) break;
    id = form.parent[map[0]];
  }
  return stack;
}
