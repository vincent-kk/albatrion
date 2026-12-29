import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { readRootAddress } from '../../../../structures/contract/utils/declarations/readRootAddress';
import { splitRuns } from '../../../../structures/contract/utils/declarations/splitRuns';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readHolder } from '../instances/readHolder';
import { listClosedWays } from './readPlacedContributions/listClosedWays';

/**
 * Read which declarations apply at the root of a template as its place brings them (contract
 * `Calculator.readPlacedContributions`). The template has one declaration for all ways to it and shares it with other
 * places, so the reading names the declaration of one way only. The open ways are grouped by the declaration they lead to,
 * because a validation asks this for each row that has an issue, and a list can state as many declarations as it likes.
 * @param engineState - The engine state after an operation.
 * @param ref - A lifetime.
 * @returns The declarations by every way that is open, or undefined where the lifetime is no root of a template or not live.
 */
export function readPlacedContributions(
  engineState: EngineState,
  ref: number,
): readonly ContributionInput[] | undefined {
  const { state, compiled } = engineState;
  const reading = engineState.readings.get(ref);
  if (!state || !reading) return undefined;
  const id = engineState.idOf.get(ref)!;
  const use = readHolder(state, compiled.facts, {
    graph: state.template[id],
    local: state.local[id],
    map: state.instanceMap[id],
  });
  if (!use?.place) return undefined;
  const { candidates, template } = use.place;
  const owners = template.owners!;
  const closed = listClosedWays(state, use);
  const openRuns = new Map<string, (readonly ContributionInput[])[]>();
  for (let candidate = 0; candidate < candidates.length; candidate++)
    for (const run of splitRuns(candidates[candidate])) {
      if (closed.has(run[0])) continue;
      const address = readRootAddress(candidate, run[0]);
      const ways = openRuns.get(address);
      if (ways) ways.push(run);
      else openRuns.set(address, [run]);
    }
  const selected = new Set(reading.selections);
  const placed: ContributionInput[] = [];
  for (let candidate = 0; candidate < owners.length; candidate++)
    for (const run of splitRuns(owners[candidate])) {
      const ways = openRuns.get(readRootAddress(candidate, run[0]));
      if (!ways) continue;
      for (let at = 0; at < run.length; at++)
        if (selected.has(run[at])) for (const way of ways) placed.push(way[at]);
    }
  return placed;
}
