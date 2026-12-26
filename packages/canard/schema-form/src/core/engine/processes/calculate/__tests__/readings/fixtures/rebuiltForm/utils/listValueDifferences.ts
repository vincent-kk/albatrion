import {
  LEAF,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { readGroupValue } from '../../../../../structures/state/utils/readings/readGroupValue';
import { listDifference, listOutputDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';

/**
 * Compare the solved and published values, the engine's own copies and the listed undeclared keys with values built in
 * full from the stored ones.
 * @param state - The settled form; read only.
 * @param bare - The same form without any listed undeclared key; it lists them again here.
 * @param tree - Its instances.
 * @returns One line per difference.
 */
export function listValueDifferences(
  state: State,
  bare: FormReading,
  { ids }: InstanceTree,
): string[] {
  return [...ids].flatMap((id) => {
    const kind = state.kind[id]!;
    if (!state.live[id]) return [];
    if (kind === VIRTUAL)
      return listOutputDifference(
        'published of group ' + id,
        state.published[id],
        readGroupValue(state, id),
      );
    if (!isField(kind)) return [];
    const slot = state.slot[id]!;
    const published = listOutputDifference(
      'published of ' + id,
      state.published[id],
      state.solved[id],
    );
    if (kind === LEAF)
      return [
        ...published,
        ...listOutputDifference(
          'solved of ' + id,
          state.solved[id],
          state.readAccepted[id]!(state, id, state.stored[slot]),
        ),
      ];
    const output = buildOutput(bare, id);
    const isListed = state.extrasSrc[slot]?.[0] === state.stored[slot];
    return [
      ...published,
      ...listOutputDifference('solved of ' + id, state.solved[id], output),
      ...listOutputDifference(
        'twin of ' + id,
        state.twin[id] ?? output,
        output,
      ),
      ...(isListed && bare.extrasSrc[slot]
        ? listDifference(
            'undeclared keys of ' + id,
            state.extrasList[slot],
            bare.extrasList[slot],
          )
        : []),
    ];
  });
}
