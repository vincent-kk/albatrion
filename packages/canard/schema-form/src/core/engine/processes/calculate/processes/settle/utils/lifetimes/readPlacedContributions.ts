import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { listBareReferences } from '../../../../structures/contract/utils/declarations/listBareReferences';
import { readRootAddress } from '../../../../structures/contract/utils/declarations/readRootAddress';
import { splitRuns } from '../../../../structures/contract/utils/declarations/splitRuns';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readHolder } from '../instances/readHolder';
import { listClosedWays } from './readPlacedContributions/listClosedWays';

/**
 * Read which declarations apply at the root of a template as its place brings them (contract
 * `Calculator.readPlacedContributions`). The template has one declaration for all ways to it and shares it with other
 * places, so the reading names the declaration of one way only.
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
  const bareAddresses = listBareReferences(candidates);
  const listRuns = (edges: typeof owners) =>
    edges.flatMap((edge, candidate) =>
      splitRuns(edge, bareAddresses).map((run) => ({
        address: readRootAddress(candidate, run[0]),
        run,
      })),
    );
  const closed = listClosedWays(state, use);
  const open = listRuns(candidates).filter(({ run }) => !closed.has(run[0]));
  return listRuns(owners).flatMap(({ address, run }) => {
    const ways = open.filter((way) => way.address === address);
    return run.flatMap((contribution, at) =>
      reading.selections.includes(contribution)
        ? ways.map((way) => way.run[at])
        : [],
    );
  });
}
