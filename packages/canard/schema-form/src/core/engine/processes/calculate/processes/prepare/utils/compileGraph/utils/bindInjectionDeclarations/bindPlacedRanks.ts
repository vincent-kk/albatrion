import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { readOwnDeclarations } from '../../../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { readItemCandidates } from '../compileTemplates/readItemCandidates';
import { type RankScope, climbRank } from './climbRank';
import type { TemplateUse } from './listTemplateUses';
import { readCandidates } from './readCandidates';

/**
 * Say for every place of a template with several what the ranks at the root of the template become there. The recursive
 * levels of a form share one template, and the rank of a handler grows with the level.
 * @param scope - The compiled form; its graphs gain the ranks.
 */
export function bindPlacedRanks(scope: RankScope): void {
  for (const [template, uses] of scope.uses) {
    if (uses.length === 1 || template.isUndeclared) continue;
    const roots = listContributions(
      readCandidates(scope.facts, { graph: template, local: 0 }),
    );
    template.hasSeveralPlaces = true;
    for (const use of uses) {
      const bound = listContributions(readUseCandidates(scope, use));
      const pairs = roots.flatMap((root) => {
        const same =
          bound.find(
            ({ contribution }) => contribution === root.contribution,
          ) ??
          bound
            .filter(
              ({ contribution }) =>
                contribution.schemaPath === root.contribution.schemaPath,
            )
            .at(-1);
        return same ? [{ root, same }] : [];
      });
      const places = (use.graph.placedRanks ??= new Map()).get(use.local) ?? [];
      use.graph.placedRanks.set(use.local, places);
      places[use.position ?? 0] = {
        template: pairs.map(({ root }) =>
          scope.input.readRank(root.contribution),
        ),
        place: pairs.map(({ same: { edge, contribution } }) =>
          climbRank(scope, use, edge, scope.input.readRank(contribution)),
        ),
      };
    }
  }
}

/** List the field's own declarations with the edges that bring them. */
const listContributions = (edges: readonly EdgeInput[]) =>
  edges.flatMap((edge) =>
    edge.contributions
      .filter((contribution) => readOwnDeclarations([contribution]).length)
      .map((contribution) => ({ edge, contribution })),
  );

/** Read the edges a place binds to the root of the template it uses. */
function readUseCandidates(
  { facts }: RankScope,
  use: TemplateUse,
): readonly EdgeInput[] {
  const owners = readCandidates(facts, use);
  if (use.position === undefined) return owners;
  const { prefix, items } = readItemCandidates(owners);
  return prefix[use.position] ?? items ?? [];
}
