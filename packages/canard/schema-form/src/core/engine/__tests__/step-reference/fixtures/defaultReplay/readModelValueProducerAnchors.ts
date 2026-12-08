import { modelValueProducers } from './modelValueProducers';

/**
 * Enumerate the uniquely numbered registrations in a product module.
 * @param file - Product module path relative to the package source directory
 * @returns The ordered anchors, including each producer and its execution condition
 */
export function readModelValueProducerAnchors(file: string) {
  let index = 0;
  return modelValueProducers.filter(row => row.file === file).flatMap(row =>
    row.anchors.map(([anchor, expected]) => ({
      id: file + ':' + index++,
      name: row.name,
      anchor,
      expected,
      condition: 'condition' in row ? row.condition : undefined,
    })),
  );
}
