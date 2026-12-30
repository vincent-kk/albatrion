import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { nameContribution } from '../../../../structures/contract/utils/declarations/nameContribution';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readHolder } from '../instances/readHolder';

/**
 * Read which declarations apply at the root of a template as its place brings them (contract
 * `Calculator.readPlacedContributions`). Places that share a template bring declarations of the same names, each with the
 * conditions it has there.
 * @param engineState - The engine state after an operation.
 * @param ref - A lifetime.
 * @returns The declarations, or undefined where the lifetime is no root of a template or not live.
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
  const selected = new Set(reading.selections);
  return template.owners!.flatMap(({ contributions }, candidate) => {
    const names = contributions
      .filter((contribution) => selected.has(contribution))
      .map(nameContribution);
    if (names.length === 0) return [];
    const placed = new Map(
      candidates[candidate].contributions.map((contribution) => [
        nameContribution(contribution),
        contribution,
      ]),
    );
    return names.flatMap((name) => {
      const contribution = placed.get(name);
      return contribution ? [contribution] : [];
    });
  });
}
