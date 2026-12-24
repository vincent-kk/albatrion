import { removeUndefined } from '@winglet/common-utils/object';

import {
  LEAF,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../structures/state/types/state';
import { clearUnplaced } from '../install/clearUnplaced';
import { releaseRow } from '../install/releaseRow';
import { journalWrite } from '../journal/journalWrite';
import { installInitialContents } from './installInitial/installInitialContents';
import { installInitialTwinRoots } from './installInitial/installInitialTwinRoots';
import { touchOwnKeys } from './installInitial/touchOwnKeys';
import { prepareInitialRoute } from './prepareInitialRoute';
import type { OriginalPolicy } from './types/originalPolicy';

/**
 * Store a source and the portion of every declared field below it, live or not, and align array items by index
 * (retiring surplus items, creating missing ones). Readings do not follow: the caller lets the fields start over, or
 * they are not live.
 *
 * @param state - the mounted form; writes `stored`, `original` and the item lists.
 * @param id - an occurrence id whose subtree takes `value`.
 * @param value - the portion of the data for `id`'s address.
 * @param originals - what the items below do with their original data.
 */
export function installInitial(
  state: State,
  id: number,
  value: unknown,
  originals: OriginalPolicy,
) {
  const current = state.kind[id];
  const template = state.template[id];
  const local = state.local[id];
  const kind =
    current !== LEAF && template.sourceRoutes?.get(local)?.isMixed
      ? prepareInitialRoute(state, id, value)
      : current;
  if (template.selections?.has(local))
    installInitialTwinRoots(state, id, value, originals, installInitial);
  const at = state.slot[id];
  // The first touch in the operation keeps the source a rollback restores; a slot the operation created has none.
  if (state.sourceAt[at] !== state.operation)
    journalWrite(state, state.stored, at, state.stored[at]);
  state.markSource(state, at);
  clearUnplaced(state, at);
  releaseRow(state, at);
  if (kind === LEAF) {
    state.stored[at] = removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS);
    return;
  }
  if (kind === OBJECT) touchOwnKeys(state, id, value);
  state.stored[at] = value;
  installInitialContents(state, id, value, kind, originals, installInitial);
}
