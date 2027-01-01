import type { ShownSite } from '../../../../../../structures/contract/types/calculator';
import {
  ARRAY,
  LEAF,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { CONTAINER_NAMES } from '../../../../constants/containerNames';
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
  if (state.kind[id] === LEAF || state.kind[id] === VIRTUAL) return site;
  const isList = state.kind[id] === ARRAY;
  const shown: ShownSite = {
    ...site,
    container: CONTAINER_NAMES[state.kind[id]],
    children: {
      isList,
      hasAny: () =>
        isRunning() &&
        readPlaces(state, id).some((child) => isShown(state, child)),
      list: () =>
        isRunning()
          ? readPlaces(state, id).flatMap((child, at) =>
              isShown(state, child)
                ? [
                    [
                      isList
                        ? String(at)
                        : state.template[child].key[state.local[child]],
                      readShownSite(state, child, isRunning),
                    ] as const,
                  ]
                : [],
            )
          : undefined,
    },
  };
  return readRows
    ? Object.defineProperty(shown, 'absentRows', {
        get: readRows,
        enumerable: true,
      })
    : shown;
}

/** Read the children of a field, also those that are not there: a row that is closed keeps its place. */
const readPlaces = (state: State, id: number): readonly number[] =>
  // What lies below a value that shows whole leaves only with the next step, and the node of this field never has it.
  closesFields(state, id) ? [] : readChildren(state, id);

/** Tell whether a child is there for its parent. */
const isShown = (state: State, child: number): boolean =>
  state.live[child] && state.kind[child] !== VIRTUAL;
