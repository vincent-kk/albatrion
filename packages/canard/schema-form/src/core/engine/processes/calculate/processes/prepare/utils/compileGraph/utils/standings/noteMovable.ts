import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import type { CompileUnit } from '../../../../types/compileUnit';
import { climbToRoot } from '../findStanding';
import { getMovableRoots } from './getMovableRoots';
import { listMovable } from './listMovable';
import { listWays } from './listWays';

/**
 * Note which declarations of an address several ways bring, themselves or by what leads to them, so that what lies below them finds where they stand. It is called
 * once for each address, before its children are compiled.
 * @param unit - The unit; gains the declarations.
 * @param parent - The field that holds the address; -1 for the root.
 * @param edges - The edges of the address.
 */
export function noteMovable(
  unit: CompileUnit,
  parent: number,
  edges: readonly EdgeInput[],
): void {
  const contributions = edges.flatMap((edge) =>
    edge.contributions.map((input) => ({ edge, input })),
  );
  if (contributions.every(({ input }) => input.ways.length < 2)) return;
  const { order, standings } = unit;
  const { ways, opens, bare } = listWays(unit, parent, contributions, () => []);
  const nodes = contributions.map((_, node) => node);
  const walked = walkSlot(
    {
      ways,
      opens,
      bare,
      count: nodes.length,
      order: { ...order, read: new Map() },
    },
    nodes,
    () => true,
    readSurroundings({ ...order, read: new Map() }, () => undefined),
  );
  /** Tell whether every way to a declaration is always open and begins where nothing changes places. Several are open then. */
  const isFixed = (node: number): boolean => {
    const { input } = contributions[node];
    return ways[node].every(
      ({ from, standing }, way) =>
        (input.ways.length > 1 ? input.ways[way] : input)?.gates.length === 0 &&
        (from === undefined
          ? standing!.root < 0 || order.isFixed[standing!.root]
          : from < nodes.length && isFixed(from)),
    );
  };
  const known = new Map<string, number>();
  const roots = getMovableRoots(unit, parent);
  const start = standings.length;
  const added = listMovable(ways, nodes.length).flatMap((node) => {
    const { edge, input } = contributions[node];
    const at = climbToRoot(
      unit,
      { parent, edge },
      input,
      readStanding(unit.compilation, input),
    );
    // The edges of several types carry one declaration each. One that only refers stands where what it refers to does.
    const name = JSON.stringify([input.id, at]);
    const root = known.get(name) ?? start + known.size;
    roots.set(input, root);
    if (known.has(name)) return [];
    known.set(name, root);
    return [{ at, compiled: walked.standings.get(node)!, isFixed: isFixed(node) }];
  });
  for (const { at, compiled, isFixed: fixed } of added) {
    standings.push(at);
    order.groups.push(-1);
    order.compiled.push(compiled);
    order.isFixed.push(fixed);
    order.isCounted.push(false);
  }
  unit.rootPrefixes = undefined;
}
