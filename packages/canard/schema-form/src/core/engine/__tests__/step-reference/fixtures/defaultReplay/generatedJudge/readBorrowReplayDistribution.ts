import { encodeReplayData } from '../encodeReplayData';
import { generateBorrowReplays } from '../generateBorrowReplays';

/**
 * Count authored features, operation kinds and distinct encoded schemas.
 * @param seeds - Seed inventory to measure, independent of selected test profile
 * @returns The counts without mounting or mutating a form
 */
export function readBorrowReplayDistribution(seeds: readonly number[]) {
  const schemas = new Set<string>();
  const features: Record<string, number> = {};
  const operations: Record<string, number> = {};
  for (const seed of seeds) {
    const scene = generateBorrowReplays(seed);
    schemas.add(JSON.stringify(encodeReplayData(scene.schema)));
    for (const feature of scene.features) features[feature] = (features[feature] ?? 0) + 1;
    for (const { kind } of scene.operations ?? []) operations[kind] = (operations[kind] ?? 0) + 1;
  }
  return { schemas: schemas.size, features, operations };
}
