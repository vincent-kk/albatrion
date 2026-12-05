import type { ProjectedField } from '../../../types/projectedField';
import { findProjectedField } from '../../projection/findProjectedField';
import type { AttachmentContexts } from '../AttachmentContexts';
import type { CheckpointReadings } from '../CheckpointReadings';
import type { AttachmentRecipes } from '../collectAttachments';

/**
 * Bind forwarded attachment recipes to the exact current field and its facets.
 * @param root - Selected projection supplying the reporting declaration
 * @param fields - Current version's memoized field readings
 * @param attachments - Ordered recipe index keyed by occurrence
 * @param contexts - Memo that binds declarations within this version
 * @returns Nothing. Old input and view objects remain outside the binding.
 */
export function bindBorrowedAttachmentContexts(
  root: ProjectedField,
  fields: CheckpointReadings,
  attachments: ReadonlyMap<string, AttachmentRecipes>,
  contexts: AttachmentContexts,
): void {
  contexts.bindBorrowed((occurrence) => {
    const recipe = attachments.get(occurrence);
    const reading = recipe && fields.get(recipe.instance);
    const field = reading && findProjectedField(root, reading.context.dataPath);
    return reading && field ? { instance: reading.instance, facets: field.facets } : undefined;
  });
}
