import { EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { orderReferenceSettings } from '../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { AbsentSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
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
  { absentRows, absentFields, selections, settings }: AbsentSite,
  read: (site: AbsentSite) => EffectiveSchema,
): EffectiveSchema {
  const { schema } = own;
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
  const declared = isWritten
    ? readOwnDeclarations(
        settings ??
          orderReferenceSettings(
            selections,
            ({ referencePriority }) => referencePriority,
          ),
      )
        .map((declaration) => declaration.schema)
        .filter(isPlainObject<Readonly<Record<string, unknown>>>)
    : [];
  held.effective = Object.freeze({
    ...own,
    schema: Object.freeze({
      ...schema,
      ...(absentRows && showRows(schema, absentRows, declared, read)),
      ...(absentFields && showFields(schema, absentFields, declared, read)),
    }),
  });
  return held.effective;
}
