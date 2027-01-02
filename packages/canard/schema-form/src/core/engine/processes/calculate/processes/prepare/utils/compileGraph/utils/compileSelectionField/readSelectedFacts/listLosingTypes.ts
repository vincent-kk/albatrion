import { intersectAllowedTypes } from '../../../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type { AlternativeGroup } from '../../../../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import { foldKinds } from './foldKinds';
import { readOwnPlaces } from './readOwnPlaces';

/** The types that give way while the types that apply share no value. */
export interface LosingTypes {
  /** The declarations that state one, by id. */
  readonly ids: ReadonlySet<number>;
  /** The open alternatives that leave none of the types that stay. */
  readonly groups: ReadonlySet<AlternativeGroup>;
  /** The kinds of the first type that stays, as it states them; undefined where none does. */
  readonly firstKinds: readonly Kind[] | undefined;
}

/**
 * List the types that give way in a conflict. One without a node does. The first of the others stays, and with it each one that shares kinds with
 * all that stay before it. What they share lies in a place of one of them, so the field keeps a node. The declarations are asked in the
 * order in which they are written, also where another one gives the settings, and the alternatives after them.
 * @param sources - What restricts the value (`SelectedKinds.sources`).
 * @param typing - The declarations among them, in that order. Every other source stands for one group of alternatives.
 * @param candidates - Every node of the address.
 * @returns At least one where the types conflict; all of them where none has a node.
 */
export function listLosingTypes(
  sources: readonly ContributionInput[],
  typing: readonly ContributionInput[],
  candidates: readonly EdgeInput[],
): LosingTypes {
  const ids = new Set<number>();
  const groups = new Set<AlternativeGroup>();
  const alternatives = sources.filter((source) => !typing.includes(source));
  let places = 0;
  let names: readonly Kind[] | undefined;
  let firstKinds: readonly Kind[] | undefined;
  for (const source of [...typing.filter((input) => sources.includes(input)), ...alternatives]) {
    if (!source.kinds?.explicit) continue;
    const own = readOwnPlaces(source, candidates);
    const shared = intersectAllowedTypes(names, source.kinds.names)!;
    if (own !== 0 && (foldKinds(shared) & (places | own)) !== 0) {
      places |= own;
      names = shared;
      firstKinds ??= source.kinds.names;
    } else if (typing.includes(source)) ids.add(source.id);
    else for (const group of source.alternatives!) groups.add(group);
  }
  return { ids, groups, firstKinds };
}
