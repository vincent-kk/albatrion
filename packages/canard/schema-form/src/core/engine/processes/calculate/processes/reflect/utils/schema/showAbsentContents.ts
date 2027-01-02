import { EMPTY_OBJECT } from '@winglet/common-utils/constant';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { AbsentSite } from '../../../../structures/contract/types/calculator';
import { readTupleKeyword } from './readTupleKeyword';
import { listWritten } from './showAbsentContents/listWritten';
import { omitTuple } from './showAbsentContents/omitTuple';
import { readShown } from './showAbsentContents/readShown';
import { showFields } from './showAbsentContents/showFields';
import { showRows } from './showAbsentContents/showRows';

/**
 * Put the settings of what is not there into the schema around it: the rows of a list, and the fields of an object in such a row.
 * @param own - The settings of the field, with what lies below as its last declaration writes it
 * @param site - The facts of the field
 * @param read - Reads the effective schema of what lies below
 * @returns The schema with the keywords the field writes
 */
export function showAbsentContents(
  own: EffectiveSchema,
  site: AbsentSite,
  read: (site: AbsentSite) => EffectiveSchema,
): EffectiveSchema {
  const { schema } = own;
  const { absentRows, absentFields, selections, settings } = site;
  if (typeof schema !== 'object' || !(absentRows || absentFields)) return own;
  // Only what is shown as written depends on the declarations beside their merge.
  const isWritten =
    absentFields?.isWritten || absentRows?.sites.includes(undefined);
  const held = readShown([
    absentRows ?? EMPTY_OBJECT,
    absentFields ?? EMPTY_OBJECT,
    isWritten ? (settings ?? selections) : EMPTY_OBJECT,
    own,
  ]);
  if (held.effective) return held.effective;
  const declared = isWritten ? listWritten(site) : [];
  const rows = absentRows && showRows(schema, absentRows, declared, read);
  held.effective = Object.freeze({
    ...own,
    schema: Object.freeze({
      ...(rows && !(readTupleKeyword(schema) in rows)
        ? omitTuple(schema)
        : schema),
      ...rows,
      ...(absentFields && showFields(schema, absentFields, declared, read)),
    }),
  });
  return held.effective;
}
