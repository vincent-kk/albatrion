import { generateBorrowReplays } from '../generateBorrowReplays';
import { readBorrowOperationTarget } from './readBorrowOperationTarget';
import { readBorrowOperationTargets } from './readBorrowOperationTargets';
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
  let removeFirstItem = 0, moveFirstItem = 0, tuplePrefixEdits = 0;
  let nonWideDrawn = 0, nonWideExercised = 0;
  const schemas = new Set<string>();
  const features: Record<string, number> = {};
  const repeated: Record<string, number> = {};
  const insideItem: Record<string, number> = {};
  const insideAlternative: Record<string, number> = {};
  const insideConditional: Record<string, number> = {};
  const beside: Record<string, Set<string>> = {};
  const operations: Record<string, number> = {};
  const inactiveRegistrations: Record<string, number> = {};
  const targets: Record<string, number> = {};
  const operationTargets: Record<string, Record<string, number>> = {};
  for (const seed of seeds) {
    const scene = generateBorrowReplays(seed);
    schemas.add(JSON.stringify(readBorrowSchemaStructure(scene.schema)));
    for (const feature of scene.features) count(features, feature);
    if (!scene.occurrences.includes('wide siblings')) {
      nonWideDrawn += scene.occurrences.length;
      nonWideExercised += scene.exercisedOccurrences;
    }
    const drawn = new Set(scene.occurrences);
    for (const feature of drawn) {
      const companions = beside[feature] ??= new Set();
      for (const companion of drawn) if (companion !== feature) companions.add(companion);
      if (scene.occurrences.filter((occurrence) => occurrence === feature).length > 1) count(repeated, feature);
      if (scene.placements.some(({ location, features }) => location === 'item' && features.includes(feature)))
        count(insideItem, feature);
      if (scene.placements.some(({ location, features }) => location === 'alternative' && features.includes(feature)))
        count(insideAlternative, feature);
      if (scene.placements.some(({ location, features }) => location === 'conditional' && features.includes(feature)))
        count(insideConditional, feature);
    }
    const firstItemEdits = new Set<string>();
    for (const operation of scene.operations ?? []) {
      if (((operation.kind === 'remove' && operation.index === 0) ||
           (operation.kind === 'move' && operation.from === 0)) &&
          readBorrowOperationTargets(scene.schema, operation.path)
            .some(part => 'items' in part && !!part.items && !('prefixItems' in part)))
        firstItemEdits.add(operation.kind);
      if (operation.kind === 'update' && readBorrowOperationTargets(scene.schema, operation.path)
        .some(part => 'prefixItems' in part && operation.index < (part.prefixItems?.length ?? 0))) tuplePrefixEdits++;
      if (operation.kind === 'onInactive') count(inactiveRegistrations, 'resolver' in operation ? 'resolver' : 'value');
      const target = readBorrowOperationTarget(scene.schema, operation);
      count(operations, operation.kind);
      count(targets, target);
      count(operationTargets[operation.kind] ??= {}, target);
    }
    if (firstItemEdits.has('remove')) removeFirstItem++;
    if (firstItemEdits.has('move')) moveFirstItem++;
  }
  return { removeFirstItem, moveFirstItem, tuplePrefixEdits, nonWideDrawn, nonWideExercised, schemas: schemas.size, features, repeated, insideItem, insideAlternative, insideConditional,
    beside: Object.fromEntries(Object.entries(beside).map(([key, entries]) => [key, [...entries].sort()])),
    operations, inactiveRegistrations, targets, operationTargets };
}
