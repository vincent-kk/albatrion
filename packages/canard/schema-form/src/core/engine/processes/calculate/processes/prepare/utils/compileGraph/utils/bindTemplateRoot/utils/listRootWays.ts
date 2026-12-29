import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import { listBareReferences } from '../../../../../../../structures/contract/utils/declarations/listBareReferences';
import {
  isHead,
  splitRuns,
} from '../../../../../../../structures/contract/utils/declarations/splitRuns';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { findStanding } from '../../findStanding';
import { isAlternative } from '../../isAlternative';
import { isOutside } from './isOutside';
import { nameCondition } from './nameCondition';

/**
 * List every way a declaration reaches the root of a template, by rank. Each run of declarations is one (`splitRuns`).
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
  const runs = candidates.flatMap((edge, candidate) =>
    splitRuns(edge, bareAddresses, unit.compilation).map((run) => ({
      candidate,
      run,
    })),
  );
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
