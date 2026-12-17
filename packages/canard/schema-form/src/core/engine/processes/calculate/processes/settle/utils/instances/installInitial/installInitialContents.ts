import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { expandPropertyRegion } from '../expandPropertyRegion';
import { installInitialItems } from './installInitialItems';

/**
 * Install the initial portions of a container's declared children.
 * @param state - The working state.
 * @param id - The already installed container.
 * @param value - Its supplied portion or absence.
 * @param kind - Its working named or positional route.
 * @param withOriginal - Whether the children keep their supplied originals.
 * @param install - The initializer for each child.
 */
export function installInitialContents(state: State, id: number, value: unknown, kind: number, withOriginal: boolean,
  install: (state: State, id: number, value: unknown, withOriginal: boolean) => void): void {
  if (kind === ARRAY) {
    installInitialItems(state, id, value, withOriginal, install);
    return;
  }
  // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
  const record = isPlainObject(value) ? value : undefined;
  if (state.graph.hasRecursiveLayout) expandPropertyRegion(state, id, record);
  const template = state.template[id];
  const local = state.local[id];
  const instanceMap = state.instanceMap[id];
  for (const child of template.children[local])
    install(state, instanceMap[child], record && getOwnProperty(record, template.key[child]), withOriginal);
}
