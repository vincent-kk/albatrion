import { isArray } from '@winglet/common-utils/filter';

import type { ReadInput } from '../../../../../../structures/contract/types/graphInput';
import { FACT_WATCH } from '../../../../../../structures/graph/constants/formulaFacts';
import type { State } from '../../../../../../structures/state/types/state';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { nameWatchedPath } from './alignWatched/nameWatchedPath';

/**
 * Put what a field remembers of the paths it watched under the list in effect now, path by path. A path it had not watched
 * counts from the value it has now, and one it no longer watches is left out.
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
  const current = listPaths(facts);
  const host = readTypedPath(state, id);
  const start = last.length - former.length;
  const values = new Map(
    former.map((path, index) => [
      nameWatchedPath(host, path),
      last[start + index],
    ]),
  );
  const aligned = last.slice(0, start);
  current.forEach((path, index) => {
    const name = nameWatchedPath(host, path);
    aligned.push(values.has(name) ? values.get(name) : facts[start + index]);
  });
  return aligned;
}

/** List the paths that the facts of a formula are about. */
function listPaths({
  [FACT_WATCH]: paths,
}: readonly unknown[]): readonly ReadInput[] {
  return isArray(paths) ? paths : [];
}
