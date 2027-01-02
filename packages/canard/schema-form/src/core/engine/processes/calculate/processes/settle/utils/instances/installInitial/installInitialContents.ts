import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { expandPropertyRegion } from '../expandPropertyRegion';
import type { OriginalPolicy } from '../types/originalPolicy';
import { installInitialItems } from './installInitialItems';

/**
 * Install the initial portions of a container's declared children.
 * @param state - The working state.
 * @param id - The already installed container.
 * @param value - Its supplied portion or absence.
 * @param kind - Its working named or positional route.
 * @param originals - What the items below do with their original data.
 * @param install - The initializer for each child.
 */
export function installInitialContents(
  state: State,
  id: number,
  value: unknown,
  kind: number,
  originals: OriginalPolicy,
  install: (
    state: State,
    id: number,
    value: unknown,
    originals: OriginalPolicy,
  ) => void,
): void {
  if (kind === ARRAY) {
    installInitialItems(state, id, value, originals, install);
    if (state.selectionAt[id] && isArray(value))
      state.work.loadedContainers.add(id);
    return;
  }
  // A non-object at an object field is rejected and admits the same children as an absent source.
  const record = isPlainObject(value) ? value : undefined;
  if (record) expandPropertyRegion(state, id);
  const template = state.contentTemplate[id];
  const local = state.contentLocal[id];
  const instanceMap = state.contentMap[id];
  let isConditional = false;
  for (const child of template.children[local]) {
    const portion = record && getOwnProperty(record, template.key[child]);
    install(state, instanceMap[child], portion, originals);
    isConditional ||=
      portion !== undefined &&
      template.selections?.get(child)?.initial.selections.length === 0;
  }
  if (isConditional || (record && state.selectionAt[id]))
    state.work.loadedContainers.add(id);
}
