import { clone } from '@winglet/common-utils/object';

import { collectFieldNodes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';
import type { FieldNode } from '@/schema-form/core/surface';

import { readEngineCheckpoint } from '../../fixtures/readEngineCheckpoint';
import type { PathReading } from '../types';

/**
 * Read each active occurrence and its solved accepted kinds.
 * @param root - Engine root at a committed boundary.
 * @param checkpoint - Published solution, including a failure diagnostic when present.
 * @returns Active paths with their node and observation.
 */
export function readPaths(
  root: FieldNode,
  checkpoint: ReadonlyMap<
    string,
    { readonly types: readonly unknown[] }
  > = readEngineCheckpoint(root),
) {
  const paths = new Map<
    string,
    PathReading & { node: FieldNode; children: readonly string[] }
  >();
  for (const node of collectFieldNodes(root)) {
    if (!node.isActive) continue;
    const solved = checkpoint.get(node.path);
    if (!solved) throw new Error('Missing published reading at ' + node.path);
    const children = node.children ?? [];
    const inactive = children.find((child) => !child.isActive);
    if (inactive)
      throw new Error('Published inactive child at ' + inactive.path);
    const prior = paths.get(node.path);
    if (prior && prior.node !== node)
      throw new Error('Duplicate live path at ' + node.path);
    paths.set(node.path, {
      node,
      children: children.map(({ path }) => path),
      types: solved.types,
      output: clone(node.outputValue),
      value: clone(node.value),
    });
  }
  return paths;
}
