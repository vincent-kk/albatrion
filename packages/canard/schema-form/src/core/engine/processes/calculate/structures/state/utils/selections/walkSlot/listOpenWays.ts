import type {
  GateCoordinate,
  SlotWalk,
  WalkWay,
} from '../../../../graph/types/selection';

/**
 * List the ways to each contribution and reference of an address that are open: it applies, and so does all that leads to it.
 * @param walk - The ways to the contributions.
 * @param applied - The positions of the contributions that apply.
 * @param areHeld - Tells whether every condition of a list holds.
 * @param firstOf - The position that stands for a declaration in the ways, of those that several candidates hold.
 * @returns The open ways by position; none where a position stands for no declaration itself.
 */
export function listOpenWays(
  { ways, count, askedGates }: Pick<SlotWalk, 'ways' | 'count' | 'askedGates'>,
  applied: readonly number[],
  areHeld: (guards: readonly GateCoordinate[]) => boolean,
  firstOf: ReadonlyMap<number, number>,
): readonly (readonly WalkWay[])[] {
  const passed: (boolean | undefined)[] = ways.map((_, node) =>
    node < count ? false : undefined,
  );
  // Where some ways give no children, one that applies can still come by such ways alone.
  for (const node of applied)
    passed[firstOf.get(node) ?? node] = askedGates ? undefined : true;
  const lets = (node: number): boolean => {
    if (!askedGates?.has(node)) return true;
    const guards = askedGates.get(node);
    return guards !== undefined && areHeld(guards);
  };
  // What a leaf leaves to the validator is no contribution, and leads to some all the same.
  const isPassed = (node: number): boolean =>
    (passed[node] ??= lets(node) && ways[node].some(isOpen));
  const isOpen = ({ from, guards }: WalkWay): boolean =>
    (from === undefined || isPassed(from)) && areHeld(guards);
  return ways.map((each, node) => {
    if ((firstOf.get(node) ?? node) !== node || !isPassed(node)) return [];
    return each.length === 1 ? each : each.filter(isOpen);
  });
}
