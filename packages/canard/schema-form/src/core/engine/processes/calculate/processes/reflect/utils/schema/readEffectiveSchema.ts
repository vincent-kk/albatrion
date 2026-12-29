import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnSchema } from './readOwnSchema';
import { showAbsentRows } from './showAbsentRows';

/**
 * State the effective schema of a live field: the settings its declarations give it, and on a list what the rows show that are
 * not there yet, by the merge and the order of precedence of a row that is there.
 * @param site - The field's schema facts
 * @param read - Reads the settings of one field or row; a caller that keeps them passes its own
 * @returns The effective schema, with the site's conflict facts
 */
export const readEffectiveSchema = (
  site: SchemaSite,
  read: (site: SchemaSite) => EffectiveSchema = readOwnSchema,
): EffectiveSchema =>
  site.absentRows
    ? showAbsentRows(read(site), site.absentRows, (row) =>
        readEffectiveSchema(row, read),
      )
    : read(site);
