import { isArrayTemplate } from '../isArrayTemplate';
import { isRecord } from '../isRecord';
import type { Solved } from '../solve';
import type { Field, Reading } from '../types';

/**
 * Find fields that can still receive a default if their selector admits one.
 * @param fields - All fields of the current Solve.
 * @param solved - Solved liveness, values and selected defaults.
 * @param start - Last committed readings indexed by instance.
 * @param existingPositions - Storage identities of previously installed array positions.
 * @param marks - Defaults already taken in this lifetime.
 * @param loadCovers - Whether a partial compound can still receive default entries.
 * @returns Empty unmarked fields in layout order, including latent candidates.
 */
export function pendingDefaults(
  fields: Field[],
  solved: Solved,
  start: Map<number, Reading>,
  existingPositions: ReadonlySet<number>,
  marks: Set<number>,
  loadCovers?: (path: string) => boolean,
): Field[] {
  return fields.filter((field) => {
    const isLoading = loadCovers?.(field.path);
    if (!isLoading && existingPositions.has(field.slot.id)) return false;
    const reading = solved.projection.bySlot.get(field.slot.id);
    const computed = solved.projection.computed.get(field.slot.id);
    const value =
      field.template.properties.size > 0 ||
      field.template.base.types?.includes('object') ||
      (!isArrayTemplate(field.template) &&
        field.template.base.types?.includes('array'))
        ? computed
          ? computed.value
          : solved.projection.base.get(field.slot.id)
        : isArrayTemplate(field.template) &&
            solved.projection.base.get(field.slot.id) === undefined &&
            Array.isArray(reading?.value) &&
            reading.value.length === 0
          ? computed?.value
          : reading?.value;
    return (
      (value === undefined ||
        (isLoading && (isRecord(value) || Array.isArray(value)))) &&
      !start.get(field.slot.instance)?.isLive &&
      !marks.has(field.slot.id)
    );
  });
}
