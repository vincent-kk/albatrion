import { generateBorrowReplays } from '../generateBorrowReplays';
import { readBorrowOperationTarget } from './readBorrowOperationTarget';
import { readBorrowSchemaStructure } from './readBorrowSchemaStructure';

/** @param counts - Mutable census. @param key - Observation category. @returns Nothing. */
function count(counts: Record<string, number>, key: string) {
  counts[key] = (counts[key] ?? 0) + 1;
}

/**
 * Count authored structures, feature placements and operations by kind and target.
 * @param seeds - Seed inventory independent of selected test profile
 * @returns Counts and per-kind target totals without mounting a form
 */
export function readBorrowReplayDistribution(seeds: readonly number[]) {
  const schemas = new Set<string>();
  const features: Record<string, number> = {};
  const repeated: Record<string, number> = {};
  const insideItem: Record<string, number> = {};
  const insideAlternative: Record<string, number> = {};
  const operations: Record<string, number> = {};
  const targets: Record<string, number> = {};
  const operationTargets: Record<string, Record<string, number>> = {};
  for (const seed of seeds) {
    const scene = generateBorrowReplays(seed);
    schemas.add(JSON.stringify(readBorrowSchemaStructure(scene.schema)));
    for (const feature of scene.features) {
      count(features, feature);
      if (scene.occurrences.filter((occurrence) => occurrence === feature).length > 1) count(repeated, feature);
      if (scene.placements.some(({ location, features }) => location === 'item' && features.includes(feature)))
        count(insideItem, feature);
      if (scene.placements.some(({ location, features }) => location === 'alternative' && features.includes(feature)))
        count(insideAlternative, feature);
    }
    for (const operation of scene.operations ?? []) {
      const target = readBorrowOperationTarget(scene.schema, operation);
      count(operations, operation.kind);
      count(targets, target);
      count(operationTargets[operation.kind] ??= {}, target);
    }
  }
  return { schemas: schemas.size, features, repeated, insideItem, insideAlternative, operations, targets, operationTargets };
}
