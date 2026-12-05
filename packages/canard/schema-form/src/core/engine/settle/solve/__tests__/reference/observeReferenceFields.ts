import type { Projection } from '../../../../__tests__/step-reference/project';
import type { Facets, Field } from '../../../../__tests__/step-reference/types';
import type { MemoryByInstance } from '../../../types/fieldMemory';

/**
 * Read live observations from the oracle, including selected settings.
 * @param layout - Final occurrence layout, including latent alternatives
 * @param projection - Oracle's completed or diagnostic projection
 * @param memory - Incoming reference keys resolved to their authored schema paths by lifetime
 * @returns Per-address observations in the common reading domain
 */
export const observeReferenceFields = (
  layout: readonly Field[],
  projection: Projection,
  memory: MemoryByInstance,
) => {
  const live = new Map<string, { field: Field; facets?: Facets }>();
  for (const field of layout) {
    const reading = projection.bySlot.get(field.slot.id);
    if (reading?.isLive && projection.readings.get(field.path) === reading)
      live.set(field.path, {
        field,
        facets: projection.selected.get(field.slot.id),
      });
  }
  return Object.fromEntries(
    [...projection.readings]
      .filter(([, reading]) => reading.isLive)
      .map(([path, reading]) => {
        const current = live.get(path);
        const facets = current?.facets;
        const unset = facets?.unsetOnInactive;
        const slot = current?.field.slot;
        const computed = slot && projection.computed.get(slot.id);
        const held = slot && memory.get(slot.instance)?.derivedKey;
        return [
          path,
          {
            types: reading.types,
            value: reading.value,
            output: reading.output,
            hasTypeConflict: reading.hasTypeConflict ?? false,
            omitEmpty: reading.omitEmpty ?? true,
            omitTrailingEmpty: reading.omitTrailingEmpty ?? false,
            defaultValue: facets?.defaultValue,
            derived:
              computed?.didThrow
                ? held?.declaration
                : facets?.derived?.expression.schemaPath,
            inactiveValue: facets?.inactiveValue,
            unsetOnInactive:
              typeof unset === 'object' ? unset.schemaPath : unset,
            injections:
              facets?.handlers?.map(({ schemaPath }) => schemaPath).sort() ??
              [],
          },
        ];
      }),
  );
};
