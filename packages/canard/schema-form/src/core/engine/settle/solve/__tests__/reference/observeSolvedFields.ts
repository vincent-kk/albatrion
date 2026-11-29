import type { PublishedReadings } from '../../../types/solvedState';

/**
 * Give the engine readings the same data-only shape as the oracle.
 * @param projection - Completed or diagnostic output by lifetime
 * @returns Per-address values, selected types and selected settings
 */
export const observeSolvedFields = (projection: PublishedReadings) =>
  Object.fromEntries(
    [...projection.fields.values()].map((field) => {
      const unset = field.departure.unsetOnInactive;
      return [
        field.context.dataPath,
        {
          types: field.types,
          value: field.value,
          output: field.output,
          hasTypeConflict: field.hasTypeConflict ?? false,
          omitEmpty: field.settings?.projection.omitEmpty ?? true,
          omitTrailingEmpty:
            field.settings?.projection.omitTrailingEmpty ?? false,
          defaultValue: field.settings?.default?.value,
          derived: field.settings?.derived,
          inactiveValue: field.departure.inactiveValue,
          unsetOnInactive: typeof unset === 'object' ? unset.schemaPath : unset,
          injections: [...field.injectDeclarations].sort(),
        },
      ];
    }),
  );
