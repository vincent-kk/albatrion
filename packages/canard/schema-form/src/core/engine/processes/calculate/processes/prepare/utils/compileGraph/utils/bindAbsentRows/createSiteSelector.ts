import type {
  AbsentFields,
  AbsentRows,
  AbsentSite,
  SchemaSite,
} from '../../../../../../structures/contract/types/calculator';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createFieldsSelector } from './createFieldsSelector';
import { createOwnSelector } from './createOwnSelector';
import type { AbsentRowReader } from './createRowReader';
import { createRowsSelector } from './createRowsSelector';
import { reuseRecent } from './reuseRecent';
import type { AbsentScope, SelectSite } from './types/absentScope';

/** A field with what lies below it. */
interface KnownSite {
  readonly own: SchemaSite;
  readonly absentRows: AbsentRows | undefined;
  readonly absentFields: AbsentFields | undefined;
  readonly site: AbsentSite;
}

/**
 * Create what tells the facts of a row that is not there, or of a field in one: the plan of its address with the conditions read
 * at the list. A list in the row has rows that are not there either, and an object has fields.
 * @param unit - The unit of the address.
 * @param id - The first field occurrence at the address.
 * @param reader - Reads in the row.
 * @param scope - What the lists of the form share.
 * @returns A function from what the reader reads to the facts. Equal facts are one object.
 */
export function createSiteSelector(
  unit: CompileUnit,
  id: number,
  reader: AbsentRowReader,
  scope: AbsentScope,
): SelectSite {
  const { graph } = unit;
  const selectOwn = createOwnSelector(unit, id, reader);
  const twins = [id, ...(graph.twinsAfter[id] ?? [])];
  const find = (kind: number) => twins.find((twin) => graph.kind[twin] === kind);
  const [list, object] = [find(ARRAY), find(OBJECT)];
  if (list === undefined && object === undefined) return selectOwn;
  const selectRows =
    list === undefined
      ? undefined
      : createRowsSelector(unit, list, reader, scope, true);
  const selectFields =
    object === undefined
      ? undefined
      : createFieldsSelector(unit, object, reader, scope);
  const recent: KnownSite[] = [];
  return (facts) => {
    const own = selectOwn(facts);
    const absentRows = selectRows?.(facts);
    const absentFields = selectFields?.(facts);
    const create = (): KnownSite => ({
      own,
      absentRows,
      absentFields,
      site: Object.freeze({
        ...own,
        ...(absentRows && { absentRows }),
        ...(absentFields && { absentFields }),
      }),
    });
    const isEqual = (each: KnownSite) =>
      each.own === own &&
      each.absentRows === absentRows &&
      each.absentFields === absentFields;
    return reuseRecent(recent, isEqual, create).site;
  };
}
