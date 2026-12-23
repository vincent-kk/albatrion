import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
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
 * Only what the form already holds is counted. A cycle that keeps adding rows would otherwise bring new rules with each
 * of them and go on until the structure limit.
 * @param state - The state after as many waves as every input may take.
 * @returns The judge of the following waves.
 */
export function createOvertime(state: State): Overtime {
  const { restless, restlessHandlers, entering } = state.work;
  const mounted = state.kind.length;
  const reached = new Set<number>();
  const handlers = new Set<number>();
  const note = (ids: Iterable<number>, known: Set<number>): void => {
    for (const id of ids) if (id < mounted) known.add(id);
  };
  let waves = 0;
  return {
    noteRows: () => {
      const isRow = (id: number) => state.kind[state.parent[id]] === ARRAY;
      note([...entering].filter(isRow), reached);
    },
    isAdvancing: () => {
      note(restless, reached);
      note(restlessHandlers, handlers);
      return ++waves <= reached.size + handlers.size;
    },
  };
}
