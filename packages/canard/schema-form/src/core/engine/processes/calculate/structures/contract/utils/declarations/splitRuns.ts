import {
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContributionInput,
  EdgeInput,
  GraphInput,
} from '../../types/graphInput';

/**
 * Split what an edge brings to the root of a template into runs. A run begins with a declaration of the field, or with a
 * setting its parent addresses to it, and takes along its pieces and what it refers to. The target of a reference beside
 * which nothing is written begins a run of its own, so a definition is one declaration however many places refer to it.
 * The order of the declarations does not tell whose piece one is: a reference and its target have one rank, so the pieces of
 * both stand behind both.
 * @param edge - The edge.
 * @param bareAddresses - The addresses of such references (`listBareReferences`).
 * @param ranks - Reads the rank of a declaration.
 * @returns The runs, in the order of their first declarations. All in one stand where its first declaration does.
 */
export function splitRuns(
  { contributions }: EdgeInput,
  bareAddresses: ReadonlySet<string>,
  { readRank }: Pick<GraphInput, 'readRank'>,
): readonly (readonly ContributionInput[])[] {
  const runs: ContributionInput[][] = [];
  const runsById = new Map<number, ContributionInput[]>();
  for (const contribution of contributions) {
    const { id, parentId, role } = contribution;
    // A parent that only validates is not on the edge.
    const around =
      (parentId !== undefined && runsById.get(parentId)) || runs.at(-1);
    const isTarget =
      around !== undefined &&
      bareAddresses.has(around[0].schemaPath) &&
      role === DECLARATION_ROLE_OVERLAY &&
      // The target of a reference has the rank of the reference, while a piece lies deeper.
      readRank(contribution).length === readRank(around[0]).length;
    const run = !around || isHead(contribution) || isTarget ? [] : around;
    if (!run.length) runs.push(run);
    run.push(contribution);
    if (contribution.host.climbSteps === 0) runsById.set(id, run);
  }
  return runs;
}

/** Tell a declaration of the field, or a setting its parent addresses to it, from what either refers to. */
export const isHead = ({ role, host }: ContributionInput): boolean =>
  role === DECLARATION_ROLE_DECLARATION || host.climbSteps > 0;
