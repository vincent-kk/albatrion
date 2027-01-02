import { acceptsSource } from '../acceptsSource';
import { isRecord } from '../isRecord';
import type { Solved } from '../solve';
import type { Field, Reading } from '../types';

/**
 * Find fields that can still receive a default if their selector admits one.
 * @param fields - All fields of the current Solve.
 * @param solved - Solved liveness, values and selected defaults.
 * @param start - Last committed readings indexed by instance.
 * @param marks - Defaults already taken in this lifetime.
 * @param loadCovers - Whether a partial compound can still receive default entries.
 * @returns Empty unmarked fields in layout order, including latent candidates.
 */
export function pendingDefaults(
  fields: Field[],
  solved: Solved,
  start: Map<number, Reading>,
  marks: Set<number>,
  loadCovers?: (path: string) => boolean,
): Field[] {
  return fields.filter((field) => {
    const isLoading = loadCovers?.(field.path);
    const reading = solved.projection.bySlot.get(field.slot.id);
    const computed = solved.projection.computed.get(field.slot.id);
    // DEFINITION.md TRANSITION 2: a closing branch has already composed its
    // revival payload, which is the source tested for an appearance default.
    const { base, closingOutputs, terminalSources } = solved.projection;
    const value = computed
      ? computed.value
      : closingOutputs.has(field.slot.id)
        ? terminalSources.get(field.slot.id)
        : base.get(field.slot.id);
    return (
      (!acceptsSource(value, reading?.accepts) ||
        (isLoading && (isRecord(value) || Array.isArray(value)))) &&
      !start.get(field.slot.instance)?.isLive &&
      !marks.has(field.slot.id)
    );
  });
}
