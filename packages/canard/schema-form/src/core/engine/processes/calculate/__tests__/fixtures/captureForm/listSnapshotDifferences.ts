import { SNAPSHOT_COLUMNS } from '../../../structures/state/constants/snapshotColumns';
import type { SharedState } from '../../../structures/state/types/sharedState';
import type { State } from '../../../structures/state/types/state';
import { RECORD_NAMES } from './listRecordLeft';

/** Members of the state that are no objects or are replaced, so the copy the snapshot was made with is out of date. */
const OUTDATED: readonly (keyof SharedState)[] = [
  'baselineOp',
  'loadData',
  'revision',
  'observation',
  'containerRevision',
  'operation',
  'liveCount',
];

/**
 * List where the snapshot of a form between two inputs is not the form: an entry of a column it keeps itself, a member it
 * no longer shares with the state, and a member of the record of an input, which would stay in it.
 * @param state - The form; read only.
 * @returns One line per place.
 */
export function listSnapshotDifferences(state: State): string[] {
  const { snapshot } = state;
  const own: readonly string[] = SNAPSHOT_COLUMNS;
  const names = new Set([...Object.keys(state), ...Object.keys(snapshot)]);
  const members = [...names].filter((name) => {
    if (name === 'snapshot' || own.includes(name)) return false;
    if (RECORD_NAMES.has(name)) return name in snapshot;
    if ((OUTDATED as readonly string[]).includes(name)) return false;
    return !Object.is(
      snapshot[name as keyof typeof snapshot],
      state[name as keyof State],
    );
  });
  const entries = SNAPSHOT_COLUMNS.flatMap((name) => {
    const length = Math.max(state[name].length, snapshot[name].length);
    return Array.from({ length }, (_, id) => id)
      .filter((id) => !Object.is(snapshot[name][id], state[name][id]))
      .map((id) => name + '[' + id + ']');
  });
  const shared = SNAPSHOT_COLUMNS.filter(
    (name) => (snapshot[name] as unknown) === state[name],
  );
  const detached = state.decisions === state.solved ? [] : ['decisions'];
  return [...members, ...entries, ...shared, ...detached].map(
    (name) => 'snapshot.' + name,
  );
}
