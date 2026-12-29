import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';
import type { AbsentRows } from '../../../../../../structures/contract/types/calculator';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createRowSelector } from './createRowSelector';
import type { RowReader } from './types/rowReader';

/**
 * Create what tells the facts of the rows of a list that are not there.
 * @param unit - The unit of the list.
 * @param list - The list.
 * @param reader - Reads for its rows.
 * @param around - The templates of the rows around the list that are not there either. One of them has no end below itself.
 * @returns A function from what the reader reads to the facts. Equal facts are one object.
 */
export function createRowsSelector(
  unit: CompileUnit,
  list: number,
  reader: RowReader,
  around: readonly CompileUnit[],
): (facts: readonly unknown[]) => AbsentRows {
  const places = (unit.places ?? []).filter(
    ({ id, position }) => id === list && position !== undefined,
  );
  const tupleLength = unit.graph.prefix[list]?.length ?? 0;
  const selectors = places.map((place) =>
    around.includes(place.template)
      ? undefined
      : createRowSelector(unit, place, reader, around),
  );
  const known: AbsentRows[] = [];
  return (facts) => {
    const sites = selectors.map((select) => select?.(facts));
    const held = known.find((rows) => sameList(rows.sites, sites));
    if (held) return held;
    const rows = Object.freeze({ sites: Object.freeze(sites), tupleLength });
    known.push(rows);
    return rows;
  };
}
