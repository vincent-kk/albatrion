import type { ScenarioNode } from './types';

/**
 * Resolve a fixture address before measurement.
 * @param root - Mounted scenario root
 * @param path - Authored absolute pointer
 * @returns The live node at the address
 * @throws If the scenario did not mount its expected shape
 */
export function requireNode(root: ScenarioNode, path: string): ScenarioNode {
  const node = root.find(path);
  if (!node) throw new Error(`Scenario field was not mounted: ${path}`);
  return node;
}
