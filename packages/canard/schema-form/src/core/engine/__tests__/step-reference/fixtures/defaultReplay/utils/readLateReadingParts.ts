import type { ReplayView } from '../types';

/**
 * Read one retained view using the same observation order for both engines.
 * @param view - Selected Solve whose observations may still be deferred
 * @param paths - Ordered list of field pointers in the fixture
 * @returns Per pointer, the reading, its inject and reset contexts, its field context, and its value, local output,
 * output, settings, flags, departure and selected declaration ids; undefined for a pointer with no reading.
 */
export function readLateReadingParts(view: ReplayView, paths: readonly string[]) {
  const fields = [...view.fields.values()];
  return paths.map((path) => {
    const field = fields.find(({ context }) => Reflect.get(context, 'dataPath') === path);
    if (!field) return undefined;
    const inject = view.injects?.find(({ rule }) => rule.instance === field.instance)?.context;
    const reset = view.resetInteraction?.find(({ rule }) => rule.instance === field.instance)?.context;
    return [field, inject, reset, field.context, field.value, field.localOutput, field.output,
      field.settings, field.flags, field.departure, field.selectedDeclarationIds] as const;
  });
}
