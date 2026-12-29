import { removeUndefined } from '@winglet/common-utils/object';

import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';
import { clearUnplaced } from '../install/clearUnplaced';
import { holdRow } from '../install/holdRow';
import { journalWrite } from '../journal/journalWrite';
import { standsInRecursion } from '../lifetimes/standsInRecursion';
import { installInitialContents } from './installInitial/installInitialContents';
import { installInitialTwinRoots } from './installInitial/installInitialTwinRoots';
import { prepareInitialRoute } from './prepareInitialRoute';
import type { OriginalPolicy } from './types/originalPolicy';

/**
 * Store a source and its declared portions through the permitted depth, live or not, and align array items by index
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
  journalWrite(state, 'stored', at);
  state.markSource(state, at);
  clearUnplaced(state, at);
  if (template.isUndeclared)
    return holdRow(
      state,
      id,
      removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS),
    );
  holdRow(state, id, undefined);
  if (kind === LEAF) {
    state.stored[at] = removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS);
    return;
  }
  state.stored[at] = value;
  if (state.depth[id] > RECURSION_DEPTH_LIMIT && standsInRecursion(state, id)) return;
  // The named fields keep nothing below a list, as its rows end below an object (`prepareInitialRoute`).
  if (current === OBJECT && kind === ARRAY)
    installInitialContents(state, id, undefined, current, originals, installInitial);
  installInitialContents(state, id, value, kind, originals, installInitial);
}
