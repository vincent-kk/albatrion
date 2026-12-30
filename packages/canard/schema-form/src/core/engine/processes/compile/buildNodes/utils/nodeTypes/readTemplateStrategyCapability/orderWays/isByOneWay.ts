import type { SchemaFragment } from '../../../../../../../structures/blueprint';

/**
 * Tell whether a single way leads from the root of the form to a fragment, so that it stands at one place among the others.
 * @param fragments - The fragments with their ways.
 * @param id - The fragment.
 * @returns False also for one below a definition that several ways bring.
 */
export function isByOneWay(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  id: number,
): boolean {
  let at = id;
  for (;;) {
    const { ways } = fragments[at];
    if (ways.length !== 1) return ways.length === 0;
    at = ways[0].holderId;
  }
}
