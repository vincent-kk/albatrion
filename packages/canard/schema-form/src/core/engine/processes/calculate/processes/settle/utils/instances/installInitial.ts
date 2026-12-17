import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { installInitialContents } from './installInitial/installInitialContents';
import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { recordLoadInitial } from '../selections/recordLoadInitial';
import { prepareInitialRoute } from './prepareInitialRoute';
import { deferCalculatedPortion } from './deferCalculatedPortion';
import { fillEmptyItem } from './fillEmptyItem';
import { rememberLoadedContainer } from './rememberLoadedContainer';
import { installInitialTwinRoots } from './installInitial/installInitialTwinRoots';

/**
 * Store the load data or an item's supplied value: every declared field takes its portion, live or not, and array
 * items are aligned with the data by index (retiring surplus items, creating missing ones). MODEL 411: "An item
 * slot's original is the portion of the load data that created it, the value supplied at insertion, or absence for a
 * slot created by a whole write, including every item of an array the write recreates".
 *
 * @param state - the mounted form; writes `stored`, `original`, `protectedSlots` and the item lists.
 * @param id - an occurrence id whose subtree takes `value`.
 * @param value - the portion of the data for `id`'s address.
 * @param withOriginal - false inside an item that a whole write or a template shift created, so no original is kept.
 * @throws "unsupported: ..." via refuseUnsupported when an array extent vacates tuple prefix places.
 */
export function installInitial(
  state: State,
  id: number,
  value: unknown,
  withOriginal = true,
) {
  const current = state.kind[id];
  if (current !== LEAF && state.injections?.installingLayout && deferCalculatedPortion(state, id, value)) return;
  const template = state.template[id];
  const local = state.local[id];
  const kind = current !== LEAF && template.sourceRoutes?.get(local)?.isMixed ? prepareInitialRoute(state, id, value) : current;
  if (template.selections?.has(local)) installInitialTwinRoots(state, id, value, withOriginal, installInitial);
  state.markSource(state, state.slot[id]);
  if (state.loadInitial) recordLoadInitial(state, state.slot[id], value);
  if (state.loading && template.selections && value !== undefined) state.supplied.add(state.slot[id]);
  state.stored[state.slot[id]] = value;
  if (state.injections && state.loading) rememberLoadedContainer(state, id, value);
  if (kind === LEAF) {
    state.stored[state.slot[id]] = removeUndefined(fillEmptyItem(state, id, value), COPY_REMOVE_UNDEFINED_OPTIONS);
    if (state.loading && !state.injections?.writeAncestry && state.readAccepted[id](state, id, value) !== undefined)
      state.protectedSlots.add(state.slot[id]);
    return;
  }
  installInitialContents(state, id, value, kind, withOriginal, installInitial);
}
