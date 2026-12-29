import { isArray } from '@winglet/common-utils/filter';

import type { ReadInput } from '../../../../../../structures/contract/types/graphInput';
import { FACT_WATCH } from '../../../../../../structures/graph/constants/formulaFacts';
import type { State } from '../../../../../../structures/state/types/state';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { nameWatchedPath } from './alignWatched/nameWatchedPath';

/** The value of a path whose former values contradict each other. No value is the same, so the formula runs. */
const CHANGED = Symbol('changed');

/**
 * Put what a field remembers of the paths it watched under the list in effect now. A path as it is written is the same path
 * wherever the field stands; another spelling is the same path where both lead to one address now. Two former paths can lead to
 * one address since a row has moved, and where they had different values the address counts as changed. A path without a former
 * one counts from the value it has now, and one that is no longer watched is left out.
 * @param state - The state at the start of a wave; read only.
 * @param id - The field, at the place it has now.
 * @param last - What the field remembers of the same formula under another list.
 * @param facts - The facts of the formula now.
 * @returns What it remembers, in the order of `facts`.
 */
export function alignWatched(
  state: State,
  id: number,
  last: readonly unknown[],
  facts: readonly unknown[],
): unknown[] {
  const former = listPaths(last);
  const start = last.length - former.length;
  const written = former.map((path) => JSON.stringify(path));
  let host: ReturnType<typeof readTypedPath> | undefined;
  const watched = listPaths(facts).map((path, index) => {
    const same = written.indexOf(JSON.stringify(path));
    if (same >= 0) return last[start + same];
    const at = (host ??= readTypedPath(state, id));
    const name = nameWatchedPath(at, path);
    const values = last.filter(
      (_, place) =>
        place >= start && nameWatchedPath(at, former[place - start]) === name,
    );
    if (values.length === 0) return facts[start + index];
    return values.every((value) => isDeepSame(value, values[0]))
      ? values[0]
      : CHANGED;
  });
  return [...last.slice(0, start), ...watched];
}

/** List the paths that the facts of a formula are about. */
function listPaths({
  [FACT_WATCH]: paths,
}: readonly unknown[]): readonly ReadInput[] {
  return isArray(paths) ? paths : [];
}
