import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { installInitialContents } from './installInitial/installInitialContents';
import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { recordLoadInitial } from '../selections/recordLoadInitial';
import { prepareInitialRoute } from './prepareInitialRoute';
import { deferCalculatedPortion } from './deferCalculatedPortion';
import { rememberLoadedContainer } from './rememberLoadedContainer';
import { installInitialTwinRoots } from './installInitial/installInitialTwinRoots';

/**
 * Store the load data or an item's supplied value: every declared field takes its portion, live or not, and array
 * items are aligned with the data by index (retiring surplus items, creating missing ones). An item's
 * original is the portion of the load data that created it, the value supplied at insertion, or absence for an item
 * created by a whole write, including every item of an array the write recreates.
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
  const at = state.slot[id];
  // The first touch in the operation keeps the source a rollback restores; a slot the operation created has none.
  if (state.sourceAt[at] !== state.operation) journalWrite(state, state.stored, at, state.stored[at]);
  state.markSource(state, at);
  if (state.loadInitial) recordLoadInitial(state, at, value);
  if (state.loading && template.selections && value !== undefined) state.supplied.add(at);
  state.stored[at] = value;
  if (state.injections && state.loading) rememberLoadedContainer(state, id, value);
  if (kind === LEAF) {
    state.stored[at] = removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS);
    if (state.loading && !state.injections?.writeAncestry && state.readAccepted[id](state, id, value) !== undefined)
      state.protectedSlots.add(at);
    return;
  }
  installInitialContents(state, id, value, kind, withOriginal, installInitial);
}
