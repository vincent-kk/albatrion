import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';

/** Judges the waves an input takes past the limit. */
export interface Overtime {
  /** Note the rows a layout step showed. */
  readonly noteRows: () => void;
  /** Tell whether the input still reaches rules, conditions or rows it had not reached since the limit. */
  readonly isAdvancing: () => boolean;
}

/**
 * Start to watch an input that reached the wave limit. A change is caused by one of the wave before, so k more waves
 * need a chain of k causes. Without a cycle they are all different: rules and conditions that change, and rows, which
 * appear a step after their list. When fewer have been reached, a rule was reached again because of itself.
 * What the form holds at the limit counts one by one. In rows made later, the places of one declaration at one depth
 * count once: a cycle that keeps adding rows would otherwise bring new rules with each of them and go on until the
 * structure limit.
 * @param state - The state after as many waves as every input may take.
 * @returns The judge of the following waves.
 */
export function createOvertime(state: State): Overtime {
  const { restlessRules, restlessHandlers, enteringFields } = state.work;
  const mounted = state.kind.length;
  const reached = new Set<number>();
  const handlers = new Set<number>();
  const firsts = new Map<Graph, Map<string, number>>();
  /** The first occurrence met that stands for this one. */
  const represent = (id: number): number => {
    if (id < mounted) return id;
    const places = firsts.get(state.template[id]) ?? new Map<string, number>();
    firsts.set(state.template[id], places);
    const place = state.local[id] + ' ' + state.depth[id];
    if (!places.has(place)) places.set(place, id);
    return places.get(place)!;
  };
  const noteRow = (_: State, id: number) => {
    if (state.kind[state.parent[id]] === ARRAY) reached.add(represent(id));
  };
  let waves = 0;
  return {
    noteRows: () => enteringFields.showEach(state, noteRow, undefined),
    isAdvancing: () => {
      for (const id of restlessRules) reached.add(represent(id));
      for (const id of restlessHandlers) handlers.add(represent(id));
      return ++waves <= reached.size + handlers.size;
    },
  };
}
