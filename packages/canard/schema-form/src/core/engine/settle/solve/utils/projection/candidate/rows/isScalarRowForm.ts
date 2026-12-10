import type { FieldSource } from '../../../../../types/sourceState';
import type { ProjectedField } from '../../../../types/projectedField';

/**
 * Decide, when a row is written, whether `CheckpointScalarProjection` can rebuild the field's
 * projection from the row and its published reading. Its clauses are the whole condition; a row
 * that is reused later reads the stored answer and tests no current data again.
 * @param field - The projection the row is written for
 * @param source - The installed source at the field's slot, absent before installation
 * @param hasLatent - Whether the row records latent children
 * @returns True when the projection is a live whole-source scalar with no supplier, transfer or child
 */
export function isScalarRowForm(
  field: ProjectedField,
  source: FieldSource | undefined,
  hasLatent: boolean,
): boolean {
  return !!source && field.isLive && !field.hasChildLayout && !hasLatent &&
    !field.isClosing && !field.terminalSource && !field.origin && !field.transition &&
    !field.opening && !field.openingLoad && !field.recursion &&
    source.storage === 'whole' &&
    (source.value === null || (typeof source.value !== 'object' && typeof source.value !== 'function')) &&
    Object.is(source.value, field.held) && Object.is(source.value, field.raw);
}
