import type { PublishedReadings } from '../../../types/solvedState';

/**
 * Copy endpoint rows in lifetime order and replace compiled functions with authored syntax data.
 * @typeParam Endpoint - Successful baseline or failed diagnostic publication
 * @param endpoint - One observation independent of subsequent Solve calls
 * @returns Replay data with no live maps or compiler-created identities
 */
export function serializeReadings<Endpoint extends PublishedReadings>(
  endpoint: Endpoint,
) {
  const { fields, ...root } = endpoint;
  return {
    ...root,
    fields: [...fields.values()]
      .sort((left, right) => left.instance - right.instance)
      .map((field) => {
        const { unsetOnInactive, ...departure } = field.departure;
        return {
          ...field,
          departure: {
            ...departure,
            unsetOnInactive:
              typeof unsetOnInactive === 'object'
                ? {
                    schemaPath: unsetOnInactive.schemaPath,
                    dependencies: unsetOnInactive.dependencies,
                  }
                : unsetOnInactive,
          },
        };
      }),
  };
}
