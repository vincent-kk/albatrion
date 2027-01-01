import type { Graph } from '../../../../../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../../../../../structures/graph/types/recursiveRead';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import { descendLayouts } from '../../utils/descendLayouts';
import { listReadOrigins } from './listReadOrigins';
import { readAddressStep } from '../../utils/readAddressStep';
import { resolvePosition } from './resolvePosition';

/**
 * Descend from every place a relative climb can end at, by the rule a fixed address follows (`descendLayouts`). Only the climb
 * is left for the running form. What no declaration offers is read through a cell of the place, because a template has one
 * coordinate for all of its places.
 * @param unit - The unit containing the expression.
 * @param argument - The authored argument and its host.
 * @param contextSlot - The occurrence of the whole form context in the graph of the form.
 * @returns The coordinate the path leads to, by the graph and coordinate where the climb ends; shared by equal routes.
 */
export function resolveRelativeTargets(
  unit: CompileUnit,
  { host, read: { climbSteps, steps } }: Pick<RecursiveRead, 'host' | 'read'>,
  contextSlot: number,
): RecursiveRead['targetsByOrigin'] {
  const { compilation } = unit;
  const parent = unit.graph.parent[host];
  const isReadAtParent = climbSteps > 0 && parent >= 0;
  const local = isReadAtParent ? parent : host;
  const climb = isReadAtParent ? climbSteps - 1 : climbSteps;
  const key = JSON.stringify([local, climb, steps.map(readAddressStep)]);
  const routes = (compilation.routesByParent ??= new Map());
  const known =
    routes.get(unit.graph) ??
    new Map<string, RecursiveRead['targetsByOrigin']>();
  routes.set(unit.graph, known);
  const shared = known.get(key);
  if (shared) return shared;

  const targets = new Map<Graph, Map<number, number>>();
  for (const [graph, start] of listReadOrigins(
    compilation,
    [unit.graph, local],
    climb,
  )) {
    const isForm = graph === compilation.root.graph;
    const end = descendLayouts(graph, isForm, start, steps);
    const target =
      end.kind === 'context'
        ? contextSlot
        : end.kind === 'field'
          ? end.at
          : resolvePosition(compilation, graph, end.at, end.rest);
    const byStart = targets.get(graph) ?? new Map<number, number>();
    targets.set(graph, byStart.set(start, target));
  }
  known.set(key, targets);
  return targets;
}
