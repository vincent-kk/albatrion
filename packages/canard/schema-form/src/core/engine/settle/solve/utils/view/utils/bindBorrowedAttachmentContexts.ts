import { readBorrowedSelection } from './readBorrowedSelection';
import type { AttachmentContexts } from '../AttachmentContexts';
import type { CheckpointReadings } from '../CheckpointReadings';
import type { AttachmentRecipes } from '../collectAttachments';

/**
 * Bind forwarded attachment recipes to the exact current field and its facets.
 * @param fields - Current version's memoized field readings
 * @param attachments - Ordered recipe index keyed by occurrence
 * @param contexts - Memo that binds declarations within this version
 * @returns Nothing. Old input and view objects remain outside the binding.
 */
export function bindBorrowedAttachmentContexts(
  fields: CheckpointReadings,
  attachments: ReadonlyMap<string, AttachmentRecipes>,
  contexts: AttachmentContexts,
): void {
  contexts.bindBorrowed((occurrence) => {
    const recipe = attachments.get(occurrence);
    const row = recipe && fields.readOccurrence(recipe.instance);
    return row?.reading ? {
      instance: row.reading.instance,
      facets: readBorrowedSelection(row, row.reading).facets,
    } : undefined;
  });
}
