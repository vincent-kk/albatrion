import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import type { SlotWalk } from '../../../../../../structures/graph/types/selection';
import { CONTAINER_KINDS } from '../../../../constants/containerKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { climbToRoot } from '../findStanding/climbToRoot';
import { addRank } from './addRank';
import { addRoot } from './addRoot';
import { getMovableRoots } from './getMovableRoots';
import { listAsked } from './listAsked';
import { listMovable } from './listMovable';
import { listWays } from './listWays';
import { placeLate } from './placeLate';

/**
 * Note which declarations of an address several ways bring, themselves or by what leads to them, so that what lies below them
 * finds where they stand. Where not all of these ways give children, they are noted once more for the children of each container
 * (`CompileUnit.givingRoots`). It is called once for each address, before its children are compiled.
 * @param unit - The unit; gains the declarations.
 * @param parent - The field that holds the address; -1 for the root.
 * @param edges - The edges of the address.
 */
export function noteMovable(
  unit: CompileUnit,
  parent: number,
  edges: readonly EdgeInput[],
): void {
  if (edges.every(({ contributions: own }) => own.every(({ ways }) => ways.length < 2)))
    return;
  const contributions = edges.flatMap((edge) =>
    edge.contributions.map((input) => ({ edge, input })),
  );
  const { order, standings } = unit;
  const { ways, copies, holders, opens, bare, readers } = listWays(
    unit,
    parent,
    contributions,
    () => [],
  );
  const nodes = contributions.map((_, node) => node);
  const walk = (asked?: SlotWalk['askedGates']) =>
    walkSlot(
      {
        ways,
        copies,
        holders,
        opens,
        bare,
        askedGates: asked,
        count: nodes.length,
        order: { ...order, read: new Map() },
      },
      nodes,
      () => true,
      readSurroundings({ ...order, read: new Map() }, () => undefined),
    ).standings;
  let compiled: ReturnType<typeof walk> | undefined;
  const readCompiled = (node: number) => (compiled ??= walk()).get(node)!;
  const fixed = new Map<number, boolean>();
  /** Tell whether every way to a declaration is always open and begins where nothing changes places. Several are open then. */
  const isFixed = (node: number): boolean => {
    const { input } = contributions[node];
    const answer =
      fixed.get(node) ??
      ways[node].every(
        ({ from, standing }, way) =>
          (input.ways.length > 1 ? input.ways[way] : input)?.gates.length ===
            0 &&
          (from === undefined
            ? standing!.root < 0 || order.isFixed[standing!.root]
            : from < nodes.length && isFixed(from)),
      );
    fixed.set(node, answer);
    return answer;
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
    return [{ at, node, compiled: placeLate(() => readCompiled(node)), isFixed: isFixed(node) }];
  });
  for (const { at, compiled, isFixed: fixed } of added) {
    const root = addRoot(unit, at, compiled, fixed);
    if (unit.rootPrefixes) addRank(unit.rootPrefixes, at.rank, root);
  }
  if (!readers) return;
  const depth = parent < 0 ? 0 : unit.graph.depth[parent] + 1;
  for (const kind of CONTAINER_KINDS) {
    const asked = listAsked(readers, kind, () => []);
    if (!asked) continue;
    const giving = walk(asked);
    const isSettled = [...asked.values()].every((gates) => !gates);
    added.forEach(({ at, node, compiled, isFixed: fixed }, index) => {
      const root = addRoot(
        unit,
        at,
        giving.get(node) ?? compiled,
        fixed && isSettled,
      );
      unit.givingRoots.set(start + index, {
        ...unit.givingRoots.get(start + index),
        depth,
        [kind]: root,
      });
    });
  }
}
