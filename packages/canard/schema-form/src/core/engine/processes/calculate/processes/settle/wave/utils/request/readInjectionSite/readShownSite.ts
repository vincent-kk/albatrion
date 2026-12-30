import type { ShownSite } from '../../../../../../structures/contract/types/calculator';
import {
  ARRAY,
  LEAF,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { readChildren } from '../../../../utils/lifetimes/readChildren';
import { readDeclaredSite } from './readDeclaredSite';

/**
 * Read what a live field shows in the form of the wave: its declarations that apply, and the children that are there.
 * @param state - The form the wave read.
 * @param id - The field.
 * @param isRunning - Tells whether the handler that reads still runs.
 */
export function readShownSite(
  state: State,
  id: number,
  isRunning: () => boolean,
): ShownSite {
  const { site, readRows } = readDeclaredSite(state, id);
  const isList = state.kind[id] === ARRAY;
  const hasChildren = state.kind[id] !== LEAF && state.kind[id] !== VIRTUAL;
  return {
    ...site,
    ...(hasChildren && {
      children: {
        isList,
        hasAny: () => isRunning() && listShown(state, id).length > 0,
        list: () =>
          isRunning()
            ? listShown(state, id).map(
                ([name, child]) =>
                  [name, readShownSite(state, child, isRunning)] as const,
              )
            : undefined,
      },
    }),
    get absentRows() {
      return readRows?.();
    },
  };
}

/**
 * List the children of a field that are there, each with its name. A row that is closed keeps its place, so the place is read
 * before the closed ones are left out.
 */
function listShown(state: State, id: number): (readonly [name: string, child: number])[] {
  // What lies below a value that shows whole leaves only with the next step, and the node of this field never has it.
  if (closesFields(state, id)) return [];
  return readChildren(state, id).flatMap((child, at) => {
    if (!state.live[child] || state.kind[child] === VIRTUAL) return [];
    const name = state.kind[id] === ARRAY ? String(at) : state.template[child].key[state.local[child]];
    return [[name, child] as const];
  });
}
