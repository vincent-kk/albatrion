import { isArray } from '@winglet/common-utils/filter';
import { clone } from '@winglet/common-utils/object';

import { collectFieldNodes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';
import type { FieldNode } from '@/schema-form/core/surface';

import type { PathReading } from '../types';

/**
 * Read each active occurrence through the public surface.
 * @param root - Engine root at a committed boundary.
 * @returns Active paths with their node and observation.
 */
export function readPaths(root: FieldNode) {
  const paths = new Map<
    string,
    PathReading & { node: FieldNode; children: readonly string[] }
  >();
  for (const node of collectFieldNodes(root)) {
    if (!node.isActive) continue;
    const schema = node.jsonSchema;
    const schemaType = typeof schema === 'object' ? schema.type : undefined;
    const type =
      schemaType ?? (node.type === 'virtual' ? 'array' : node.schemaType);
    const types: readonly unknown[] = isArray(type)
      ? type
      : type === undefined
        ? []
        : [type];
    paths.set(node.path, {
      node,
      children: node.children?.map(({ path }) => path) ?? [],
      types:
        typeof schema === 'object' &&
        schema.nullable === true &&
        !types.includes('null')
          ? [...types, 'null']
          : types,
      output: clone(node.outputValue),
      value: clone(node.value),
    });
  }
  return paths;
}
