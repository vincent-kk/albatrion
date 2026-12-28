import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { findRootSite } from './findRootSite';
import { isOutside } from './isOutside';

/**
 * List every way a declaration reaches the root of a template, by rank. A way begins with a declaration of the field, or
 * with a setting its parent addresses to it, and takes along what that refers to.
 * @param unit - The unit that uses the template.
 * @param request - Where it uses the template, with the edges of the root.
 * @returns Each way with the address of its declaration.
 */
export function listRootWays(
  unit: CompileUnit,
  { id, position, candidates }: TemplateRequest,
): readonly (readonly [address: string, way: RootWay])[] {
  const runs = candidates.flatMap(({ contributions }, candidate) => {
    const heads: ContributionInput[][] = [];
    for (const contribution of contributions)
      if (heads.length === 0 || isHead(contribution))
        heads.push([contribution]);
      else heads.at(-1)!.push(contribution);
    return heads.map((run) => ({ candidate, run }));
  });
  if (candidates.length > 1)
    runs.sort((left, right) =>
      unit.compareContributions(left.run[0], right.run[0]),
    );
  const parent = position === undefined ? unit.graph.parent[id] : id;
  return runs.map(({ candidate, run }, index) => {
    const [head] = run;
    const kind = head.admissionOnly
      ? 'tag'
      : head.host.climbSteps > 0
        ? 'control'
        : '';
    return [
      JSON.stringify([candidate, head.schemaPath, kind]),
      {
        candidate,
        contributions: run,
        conditions: head.gates.filter(isOutside),
        root: findRootSite(
          unit,
          { parent, edge: candidates[candidate], position },
          head,
        ),
        position: index,
      },
    ];
  });
}

/** Tell a contribution that begins a way from one that comes with it. */
const isHead = ({ role, host }: ContributionInput): boolean =>
  role === DECLARATION_ROLE_DECLARATION || host.climbSteps > 0;
