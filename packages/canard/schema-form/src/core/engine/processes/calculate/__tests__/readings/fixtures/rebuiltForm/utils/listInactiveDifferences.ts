import { collectInactiveChanges } from '../../../../../processes/settle/collect/utils/inactive/collectInactiveChanges';
import { listSubtree } from '../../../../../processes/settle/utils/lifetimes/listSubtree';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { InactiveState } from '../../../../../structures/state/types/inactiveState';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';

/**
 * Compare the values the live fields list for the hidden ones below them with a list collected as on a first load.
 * @param engineState - The engine state; read only.
 * @param state - The settled form.
 * @returns One line per difference; none for a form without conditions, which keeps no such list.
 */
export function listInactiveDifferences(
  engineState: EngineState,
  state: State,
): string[] {
  if (!engineState.inactive) return [];
  const inactive: InactiveState = {
    owners: new Map(),
    entriesByPath: new Map(),
  };
  collectInactiveChanges(
    { ...engineState, readings: new Map(), inactive },
    state,
    {
      candidates: listSubtree(state, 0).filter((id) => state.live[id]),
      entering: 'arrival',
      loadScope: 0,
      target: 0,
      isWrite: false,
      commits: true,
      touches: [],
      reports: undefined,
      departures: [],
      relocations: [],
      addressed: [],
    },
  );
  return [
    ...listDifference(
      'values of hidden fields',
      listEntries(engineState.inactive),
      listEntries(inactive),
    ),
    ...listDifference(
      'values of hidden fields by path',
      engineState.inactive.entriesByPath,
      inactive.entriesByPath,
    ),
  ];
}

/** The entries of every owner that has any. */
function listEntries({ owners }: InactiveState): Map<number, unknown> {
  return new Map(
    [...owners]
      .filter(([, { entries }]) => entries.length)
      .sort(([left], [right]) => left - right)
      .map(([ref, { entries }]) => [ref, entries]),
  );
}
