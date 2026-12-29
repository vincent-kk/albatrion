import {
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { findStanding } from '../../findStanding';
import { isAlternative } from '../../isAlternative';
import { isOutside } from './isOutside';
import { listBareReferences } from './listBareReferences';
import { nameCondition } from './nameCondition';

/**
 * List every way a declaration reaches the root of a template, by rank. A way begins with a declaration of the field, or
 * with a setting its parent addresses to it, and takes along what that refers to. The target of a reference beside which
 * nothing is written begins a way of its own, so a definition is one declaration however many places refer to it.
 * @param unit - The unit that uses the template.
 * @param request - Where it uses the template, with the edges of the root.
 * @returns Each way with the address of its declaration.
 */
export function listRootWays(
  unit: CompileUnit,
  { id, position, candidates }: TemplateRequest,
): readonly (readonly [address: string, way: RootWay])[] {
  const bareAddresses = listBareReferences(candidates);
  const isBare = ({ schemaPath }: ContributionInput) =>
    bareAddresses.has(schemaPath);
  // The target of a reference has the rank of the reference, while a fragment lies deeper.
  const readDepth = (contribution: ContributionInput) =>
    unit.compilation.readRank(contribution).length;
  const runs = candidates.flatMap(({ contributions }, candidate) => {
    const heads: ContributionInput[][] = [];
    for (const contribution of contributions) {
      const run = heads.at(-1);
      if (
        !run ||
        isHead(contribution) ||
        (isBare(run[0]) &&
          contribution.role === DECLARATION_ROLE_OVERLAY &&
          readDepth(contribution) === readDepth(run[0]))
      )
        heads.push([contribution]);
      else run.push(contribution);
    }
    return heads.map((run) => ({ candidate, run }));
  });
  if (candidates.length > 1)
    runs.sort((left, right) =>
      unit.compareContributions(left.run[0], right.run[0]),
    );
  const parent = position === undefined ? unit.graph.parent[id] : id;
  return runs.map(({ candidate, run }, index) => {
    const [head] = run;
    const conditions = head.gates.filter(isOutside);
    const place = { parent, edge: candidates[candidate], position };
    const kind = head.admissionOnly
      ? 'tag'
      : head.host.climbSteps > 0
        ? 'control'
        : isHead(head)
          ? ''
          : 'target';
    return [
      JSON.stringify([candidate, head.schemaPath, kind, isAlternative(head)]),
      {
        candidate,
        contributions: run,
        conditions,
        conditionNames: conditions.map(nameCondition),
        standing: { ...findStanding(unit, place, head), position: index },
        layoutPlace: candidates[candidate].readLayoutPlace(head),
        ...(isBare(head) && { isBare: true }),
      },
    ];
  });
}

/** Tell a contribution that begins a way from one that comes with it. */
const isHead = ({ role, host }: ContributionInput): boolean =>
  role === DECLARATION_ROLE_DECLARATION || host.climbSteps > 0;
