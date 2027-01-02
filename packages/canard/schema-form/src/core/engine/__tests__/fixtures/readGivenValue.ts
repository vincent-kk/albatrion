import type { FieldNode } from '@/schema-form/core/surface';

import type { FieldNodeRecord } from '../../structures/record';

/**
 * Read the value to open a form anew with, so that the field `p` shows what it shows now. While the types that apply to the field share no
 * value it has none, and what it was given last still chooses its input (`prepare/DETAIL.md`), so the new form is given that as well.
 * @param root - The form.
 */
export const readGivenValue = (root: FieldNode): unknown => {
  const field = root.find('/p') as (FieldNode & Pick<FieldNodeRecord<never>, '__schema__'>) | null;
  return field?.__schema__.hasTypeConflict
    ? { ...(root.value as object), p: field.source }
    : root.value;
};
