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
 * setting its parent addresses to it, and takes along what that refers to. The target of a reference beside which nothing is
 * written begins a run of its own, so a definition is one declaration however many places refer to it.
 * @param edge - The edge.
 * @param bareAddresses - The addresses of such references (`listBareReferences`).
 * @param ranks - Reads the rank of a declaration.
 * @returns The runs in order. All in one stand where its first declaration does.
 */
export function splitRuns(
  { contributions }: EdgeInput,
  bareAddresses: ReadonlySet<string>,
  { readRank }: Pick<GraphInput, 'readRank'>,
): readonly (readonly ContributionInput[])[] {
  const runs: ContributionInput[][] = [];
  for (const contribution of contributions) {
    const run = runs.at(-1);
    if (
      !run ||
      isHead(contribution) ||
      (bareAddresses.has(run[0].schemaPath) &&
        contribution.role === DECLARATION_ROLE_OVERLAY &&
        // The target of a reference has the rank of the reference, while a fragment lies deeper.
        readRank(contribution).length === readRank(run[0]).length)
    )
      runs.push([contribution]);
    else run.push(contribution);
  }
  return runs;
}

/** Tell a declaration of the field, or a setting its parent addresses to it, from what either refers to. */
export const isHead = ({ role, host }: ContributionInput): boolean =>
  role === DECLARATION_ROLE_DECLARATION || host.climbSteps > 0;
