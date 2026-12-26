import { buildReading } from '../../../../../processes/settle/collect/utils/buildReading';
import { listSubtree } from '../../../../../processes/settle/utils/lifetimes/listSubtree';
import { readRef } from '../../../../../processes/settle/utils/lifetimes/readRef';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference, listOutputDifference } from './listDifference';

/** Members of the engine state that hold an entry per lifetime. */
const PER_LIFETIME = [
  'readings',
  'sourcePairs',
  'assembled',
  'staleSources',
  'interactions',
] as const;

/**
 * Compare the reading of every live field with one built without any earlier reading, and look for entries of
 * lifetimes that ended.
 * @param engineState - The engine state; read only.
 * @param state - The settled form without any listed undeclared key.
 * @returns One line per difference.
 */
export function listReadingDifferences(
  engineState: EngineState,
  state: State,
): string[] {
  const { idOf, departed, readings } = engineState;
  const bare: EngineState = {
    ...engineState,
    readings: new Map(),
    sourcePairs: new Map(),
    assembled: new Map(),
    staleSources: new Set(),
  };
  const refs = new Map(
    listSubtree(state, 0)
      .filter((id) => state.live[id])
      .map((id) => [readRef(engineState, state, id), id]),
  );
  const held = new Map([...idOf].filter(([ref]) => !departed.includes(ref)));
  return [
    ...listDifference('fields of the lifetimes', held, refs),
    ...[...refs].flatMap(([ref, id]) => {
      const reading = readings.get(ref);
      const rebuilt = buildReading(bare, state, id, ref);
      if (!reading) return ['no reading of ' + id];
      return (Object.keys(rebuilt) as (keyof typeof rebuilt)[]).flatMap(
        (name) =>
          (name === 'value' || name === 'output'
            ? listOutputDifference
            : listDifference)(
            name + ' of the reading of ' + id,
            reading[name],
            rebuilt[name],
          ),
      );
    }),
    ...PER_LIFETIME.flatMap((name) =>
      listDifference(
        name + ' of ended lifetimes',
        [...engineState[name].keys()].filter((ref) => !refs.has(ref)),
        [],
      ),
    ),
  ];
}
