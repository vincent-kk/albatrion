import { READ_INPUT_CLIMB_STEPS_KEY } from '../../../../../../../structures/graph/constants/admission';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../../../../structures/graph/types/recursiveRead';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { listReadOrigins } from './listReadOrigins';
import { readAddressStep } from './readAddressStep';
import { readLayoutStep } from './readLayoutStep';
import { resolvePosition } from './resolvePosition';

/**
 * Bind the cell of each possible list or property reached after a relative climb.
 * @param unit - The unit containing the expression.
 * @param binding - Its host and authored read.
 * @returns Coordinates keyed by the actual start of the descent. Direct leaf reads need none.
 */
export function resolveRelativeCells(
  unit: CompileUnit,
  { host, read }: RecursiveRead,
): RecursiveRead['cellsByOrigin'] {
  const { compilation } = unit;
  if (
    !compilation.root.graph.hasRecursiveLayout ||
    !(READ_INPUT_CLIMB_STEPS_KEY in read)
  )
    return;
  const parent = unit.graph.parent[host];
  const sharesParent = read.climbSteps > 0 && parent >= 0;
  const local = sharesParent ? parent : host;
  const climb = sharesParent ? read.climbSteps - 1 : read.climbSteps;
  const key = JSON.stringify([local, climb, read.steps.map(readAddressStep)]);
  const routes = (compilation.routesByParent ??= new Map());
  const known =
    routes.get(unit.graph) ?? new Map<string, RecursiveRead['cellsByOrigin']>();
  routes.set(unit.graph, known);
  if (known.has(key)) return known.get(key);

  const cells = new Map<Graph, Map<number, number>>();
  for (const [graph, start] of listReadOrigins(
    compilation,
    [unit.graph, local],
    climb,
  )) {
    let at = start;
    for (let index = 0; at >= 0; index++) {
      const isAtEnd = index === read.steps.length;
      const child = isAtEnd
        ? -1
        : readLayoutStep(graph, at, read.steps[index])[1];
      if (
        graph.kind[at] === ARRAY ||
        graph.propertyRegions?.has(at) ||
        (child < 0 && graph.kind[at] === OBJECT)
      ) {
        const positions = cells.get(graph) ?? new Map<number, number>();
        positions.set(
          start,
          resolvePosition(compilation, graph, at, read.steps.slice(index)),
        );
        cells.set(graph, positions);
        break;
      }
      at = child;
    }
  }
  const result = cells.size ? cells : undefined;
  known.set(key, result);
  return result;
}
