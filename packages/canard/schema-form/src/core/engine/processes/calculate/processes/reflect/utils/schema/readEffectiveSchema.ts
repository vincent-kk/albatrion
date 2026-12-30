import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type {
  AbsentSite,
  SchemaSite,
} from '../../../../structures/contract/types/calculator';
import { readOwnSchema } from './readOwnSchema';
import { showAbsentContents } from './showAbsentContents';

/**
 * State the effective schema of a field: the settings its declarations give it, and on a list what the rows show that are not
 * there yet, by the merge and the order of precedence of a row that is there.
 * @param site - The field's schema facts
 * @param read - Reads the settings of one field or row; a caller that keeps them passes its own
 * @returns The effective schema, with the site's conflict facts
 */
export const readEffectiveSchema = (
  site: AbsentSite,
  read: (site: SchemaSite) => EffectiveSchema = readOwnSchema,
): EffectiveSchema =>
  showAbsentContents(read(site), site, (below) =>
    readEffectiveSchema(below, read),
  );
