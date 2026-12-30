import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../../structures/contract/types/calculator';
import { takesFields } from '../../../../../../structures/contract/utils/kinds/takesFields';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createFieldsSelector } from './createFieldsSelector';
import { createOwnSelector } from './createOwnSelector';
import { createKeptAnswers } from './createKeptAnswers';
import type { AbsentRowReader } from './createRowReader';
import { createRowsSelector } from './createRowsSelector';
import type { AbsentScope, SelectSite } from './types/absentScope';

/** An object without a field: it shows `properties` where a declaration writes it, and nothing in it. */
const NO_FIELDS: AbsentFields = Object.freeze({
  names: EMPTY_ARRAY,
  sites: EMPTY_ARRAY,
});

/**
 * Create what tells the facts of a row that is not there, or of a field in one: the plan of its address with the conditions read
 * at the list. A list in the row has rows that are not there either, and an object has fields while the types that apply leave it
 * one (`takesFields`). While the types have none in common the field is there without fields, as its node is, and has rows only
 * where the first type makes it a list.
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
  const findKept = createKeptAnswers<AbsentSite>(unit.compilation.inputs);
  return (facts) => {
    const own = selectOwn(facts);
    const { hasTypeConflict, kinds } = own;
    const absentRows =
      hasTypeConflict && !kinds.includes(SCHEMA_TYPE_ARRAY)
        ? undefined
        : selectRows?.(facts);
    const readFields = () =>
      hasTypeConflict ? NO_FIELDS : selectFields?.(facts);
    const absentFields = takesFields(own) ? readFields() : undefined;
    return findKept([own, absentRows, absentFields], () =>
      Object.freeze({
        ...own,
        ...(absentRows && { absentRows }),
        ...(absentFields && { absentFields }),
      }),
    );
  };
}
