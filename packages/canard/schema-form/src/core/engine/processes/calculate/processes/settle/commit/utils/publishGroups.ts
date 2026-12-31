import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { readGroupValue } from '../../../../structures/state/utils/readings/readGroupValue';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publish the tuple of every virtual group whose liveness changed or one of whose members published a change. A group
 * that is not live publishes `undefined`, and one whose tuple equals its published one publishes nothing.
 * @param state - The mounted state at commit. Reads `changedOccurrences`; sets `published` of each group whose tuple changed,
 *   journaled.
 * @param notify - The occurrences this commit published; gains each group whose tuple changed.
 */
export function publishGroups(state: State, notify: number[]) {
  const { changedOccurrences } = state;
  let groups: number[] | null = null;
  for (let index = 0; index < changedOccurrences.length; index++)
    if (state.kind[changedOccurrences[index]] === VIRTUAL) (groups ??= []).push(changedOccurrences[index]);
  for (let notifyIndex = 0; notifyIndex < notify.length; notifyIndex++) {
    const id = notify[notifyIndex];
    const mg = state.template[id].memberGroups[state.local[id]];
    if (mg !== undefined)
      for (let mgIndex = 0; mgIndex < mg.length; mgIndex++)
        (groups ??= []).push(state.instanceMap[id][mg[mgIndex]]);
  }
  if (groups !== null)
    for (const group of new Set(groups)) {
      const tuple = state.live[group] ? readGroupValue(state, group) : undefined;
      if (isSameOutput(state.published[group], tuple)) continue;
      journalWrite(state, 'published', group);
      state.published[group] = tuple;
      notify.push(group);
    }
}
