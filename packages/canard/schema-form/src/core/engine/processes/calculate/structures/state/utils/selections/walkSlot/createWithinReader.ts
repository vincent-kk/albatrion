import type { OpenAlternative } from '../../../../../../../structures/blueprint';
import type { SlotWalk, WalkWay } from '../../../../graph/types/selection';

/** Reads the open alternatives around a contribution, undefined for a way that none holds. */
type ReadWithin = (node: number) => ReadonlySet<OpenAlternative | undefined>;

/**
 * Create a reader of the open alternatives around the contributions of an address. Each one is read once.
 * @param open - The open ways by position.
 * @param opens - The open alternative that a position states, if it states one.
 */
export function createWithinReader(
  open: readonly (readonly WalkWay[])[],
  opens: SlotWalk['opens'],
): ReadWithin {
  const around = new Map<number, ReadonlySet<OpenAlternative | undefined>>();
  const readWithin: ReadWithin = (node) => {
    const known = around.get(node);
    if (known) return known;
    const alternatives = new Set(
      open[node].flatMap(({ from }) => {
        if (from === undefined) return [undefined];
        const alternative = opens[from];
        return alternative ? [alternative] : [...readWithin(from)];
      }),
    );
    around.set(node, alternatives);
    return alternatives;
  };
  return readWithin;
}
