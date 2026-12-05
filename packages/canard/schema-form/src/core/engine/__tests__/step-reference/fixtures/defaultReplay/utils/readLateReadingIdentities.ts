import type { ReplayView } from '../types';

/**
 * Read one retained view using the same observation order for both engines.
 * @param view - Selected Solve whose observations may still be deferred
 * @param paths - Ordered list of field pointers in the fixture
 * @param identity - Assign labels shared across observations of this replay
 * @returns The selected field, attachment and payload reference labels at each pointer.
 */
export function readLateReadingIdentities(
  view: ReplayView,
  paths: readonly string[],
  identity: (value: unknown) => number | undefined,
) {
  const fields = [...view.fields.values()];
  return paths.map((path) => {
    const field = fields.find(({ context }) => Reflect.get(context, 'dataPath') === path);
    if (!field) return undefined;
    const inject = view.injects?.find(({ rule }) => rule.instance === field.instance)?.context;
    const reset = view.resetInteraction?.find(({ rule }) => rule.instance === field.instance)?.context;
    return [field, inject, reset, field.context, field.value, field.localOutput, field.output,
      field.settings, field.flags, field.departure, field.selectedDeclarationIds]
      .map(identity);
  });
}
