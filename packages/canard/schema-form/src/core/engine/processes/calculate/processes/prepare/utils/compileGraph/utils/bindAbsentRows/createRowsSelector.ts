import { maxLite } from '@winglet/common-utils/math';

import type {
  AbsentRows,
  AbsentSite,
} from '../../../../../../structures/contract/types/calculator';
import type { CompileUnit } from '../../../../types/compileUnit';
import { comesBack } from './comesBack';
import { createKeptAnswers } from './createKeptAnswers';
import { createRowReader } from './createRowReader';
import { createSiteSelector } from './createSiteSelector';
import { selectOnce } from './selectOnce';
import type { AbsentScope, Select } from './types/absentScope';
import type { RowReader } from './types/rowReader';

/** Tells of a place of the tuple that no declaration offers. */
const selectNone = () => null;

/**
 * Create what tells the facts of the rows of a list that are not there.
 * @param unit - The unit of the list.
 * @param list - The list.
 * @param reader - Reads for its rows.
 * @param scope - What the lists of the form share.
 * @param isInRow - Whether the list lies in a row that is not there. A definition that comes back to itself has no end there,
 *   and definitions that call each other have a multitude of ways.
 * @returns A function from what the reader reads to the facts. Equal facts are one object.
 */
export function createRowsSelector(
  unit: CompileUnit,
  list: number,
  reader: RowReader,
  scope: AbsentScope,
  isInRow = false,
): (facts: readonly unknown[]) => AbsentRows {
  const places = (unit.places ?? []).filter(
    ({ id, position }) => id === list && position !== undefined,
  );
  const tupleLength = unit.graph.prefix[list]?.length ?? 0;
  const selectors: (Select<AbsentSite | null> | undefined)[] = Array.from(
    { length: maxLite(tupleLength, (places.at(-1)?.position ?? -1) + 1) },
    () => selectNone,
  );
  for (const place of places) {
    const { template, position } = place;
    if (isInRow && comesBack(template, scope.returns)) {
      selectors[position!] = undefined;
      continue;
    }
    const row = createRowReader(unit, place, reader);
    selectors[position!] = selectOnce(template, row, scope.rows, () =>
      createSiteSelector(template, 0, row, scope),
    );
  }
  const findKept = createKeptAnswers<AbsentRows>(unit.compilation.inputs);
  return (facts) => {
    const sites = selectors.map((select) => select?.(facts));
    return findKept(sites, () =>
      Object.freeze({ sites: Object.freeze(sites), tupleLength }),
    );
  };
}
