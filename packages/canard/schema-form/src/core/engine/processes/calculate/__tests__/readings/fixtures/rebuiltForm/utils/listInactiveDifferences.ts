import { collectInactiveChanges } from '../../../../../processes/settle/collect/utils/inactive/collectInactiveChanges';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { InactiveState } from '../../../../../structures/state/types/inactiveState';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';

/**
 * Compare the values the live fields list for the hidden ones below them with a list collected anew. It asks for every
 * field of the form, hidden ones included, and so uses nothing of what tells an input where to look.
 * @param engineState - The engine state; read only.
 * @param state - The settled form.
 * @param tree - The instances of the form.
 * @returns One line per difference.
 */
export function listInactiveDifferences(
  engineState: EngineState,
  state: State,
  { ids }: InstanceTree,
): string[] {
  const inactive: InactiveState = {
    owners: new Map(),
    entriesByPath: new Map(),
  };
  collectInactiveChanges(
    { ...engineState, readings: new Map(), inactive },
    state,
    {
      candidates: [...ids].filter((id) => isField(state.kind[id])),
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
      sortOwners(engineState.inactive),
      sortOwners(inactive),
    ),
    ...listDifference(
      'values of hidden fields by path',
      engineState.inactive.entriesByPath,
      inactive.entriesByPath,
    ),
  ];
}

/** The owners in the order of their references: an owner that lists nothing is kept by neither side. */
const sortOwners = ({ owners }: InactiveState): InactiveState['owners'] =>
  new Map([...owners].sort(([left], [right]) => left - right));
