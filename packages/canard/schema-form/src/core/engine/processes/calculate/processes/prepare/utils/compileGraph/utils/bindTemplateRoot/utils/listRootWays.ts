import { readRootAddress } from '../../../../../../../structures/contract/utils/declarations/readRootAddress';
import { splitRuns } from '../../../../../../../structures/contract/utils/declarations/splitRuns';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { findStanding } from '../../findStanding';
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
  const runs = candidates.flatMap((edge, candidate) =>
    splitRuns(edge).map((run, at, all) => ({
      candidate,
      run,
      target: all.at(at + 1)?.[0],
    })),
  );
  if (candidates.length > 1)
    runs.sort((left, right) =>
      unit.compareContributions(left.run[0], right.run[0]),
    );
  const parent = position === undefined ? unit.graph.parent[id] : id;
  return runs.map(({ candidate, run, target }, index) => {
    const [head] = run;
    const conditions = head.gates.filter(isOutside);
    const place = { parent, edge: candidates[candidate], position };
    return [
      readRootAddress(candidate, head),
      {
        candidate,
        contributions: run,
        conditions,
        conditionNames: conditions.map(nameCondition),
        standing: { ...findStanding(unit, place, head), position: index },
        layoutPlace: candidates[candidate].readLayoutPlace(head),
        ...(head.isBareReference && {
          isBare: true,
          ...(target && { target: readRootAddress(candidate, target) }),
        }),
      },
    ];
  });
}
