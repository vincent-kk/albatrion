import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import type { WatchExitObservation } from './compareWatchExitDeliveries';

/**
 * List the paths whose listeners received one event bit in one step.
 * @param observation - One step of the candidate history
 * @param bit - Event bit to select
 * @returns Paths in listener order
 */
export const deliveredPathsFor = (
  observation: WatchExitObservation,
  bit: FieldNodeEventType,
): string[] =>
  observation.delivered.flatMap(({ path, type }) =>
    type & bit ? [path] : [],
  );

/**
 * List the paths that received the controlled-properties bit in one step.
 * @param observation - One step of the candidate history
 * @returns Marked paths in call order
 */
export const watchDeliveries = (observation: WatchExitObservation): string[] =>
  deliveredPathsFor(observation, FieldNodeEventType.UpdateControlledProperties);

/**
 * Build N unrelated watchers reading the anchor.
 * @param count - Watcher count
 * @returns Declarations keyed `u0`..`u(count-1)`
 */
export const unrelated = (count: number): Record<string, BlueprintSchema> => {
  const properties: Record<string, BlueprintSchema> = {};
  for (let index = 0; index < count; index++)
    properties[`u${index}`] = {
      type: 'number',
      controls: { watch: ['../anchor'] },
    };
  return properties;
};
