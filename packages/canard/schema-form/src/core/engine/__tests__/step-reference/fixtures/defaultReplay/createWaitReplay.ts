import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** A default vertex with an ordered list of direct prerequisites. */
export type WaitReplayVertex = readonly [string, ...string[]];

/**
 * Bind graph vertices to ungated fields and add default-only gate rules.
 * @param waits - Vertices in chooser order followed by each vertex's prerequisite keys
 * @param latent - Vertices whose gate records reads but gives no candidate
 * @returns An authored form whose Solve supplies those direct inputs to the chooser
 */
export function createWaitReplay(
  waits: readonly WaitReplayVertex[],
  latent: readonly string[] = [],
): ReplayScene {
  const field: AuthoredSchema = { type: 'number' };
  return {
    value: {},
    schema: {
      type: 'object',
      properties: Object.fromEntries(waits.map(([name]) => [name, field])),
      allOf: waits.map(([name, ...prerequisites]) => ({
        controls: {
          active: [
            latent.includes(name) ? 'false' : 'true',
            ...prerequisites.map((key) => `./${key} !== 2`),
          ].join(' && '),
        },
        properties: { [name]: { default: 1 } },
      })),
    },
  };
}
