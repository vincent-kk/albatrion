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
  // A row that is closed keeps its place, so the place is read before the closed ones are left out.
  const readName = (child: number, at: number) =>
    isList ? String(at) : state.template[child].key[state.local[child]];
  const isShown = (child: number) =>
    state.live[child] && state.kind[child] !== VIRTUAL;
  // What lies below a value that shows whole leaves only with the next step, and the node of this field never has it.
  const readAll = () => (closesFields(state, id) ? [] : readChildren(state, id));
  const hasAny = () => isRunning() && readAll().some(isShown);
  const list = () =>
    isRunning()
      ? readAll().flatMap((child, at) =>
          isShown(child)
            ? [
                [
                  readName(child, at),
                  readShownSite(state, child, isRunning),
                ] as const,
              ]
            : [],
        )
      : undefined;
  return {
    ...site,
    ...(hasChildren && { children: { isList, hasAny, list } }),
    get absentRows() {
      return readRows?.();
    },
  };
}
