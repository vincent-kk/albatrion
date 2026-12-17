import { isArray, isObject } from '@winglet/common-utils/filter';
import { getDataProperty, setDataProperty } from '@winglet/common-utils/object';

import { type FieldNode, isTerminalNode } from '../../../../surface';
import { collectFieldNodes } from './collectFieldNodes';

/**
 * Restore stored terminal sources over a fresh copy of the output.
 * @param root - The live form root
 * @returns A load value with raw terminal sources, applied deepest last
 */
export const readRawSources = (root: FieldNode): unknown => {
  if (isTerminalNode(root) && root.source !== undefined)
    return structuredClone(root.source);
  const output: unknown = structuredClone(root.outputValue);
  if (!isObject(output)) return output;

  const nodes = collectFieldNodes(root).sort(
    (left, right) => left.depth - right.depth,
  );
  for (const node of nodes)
    if (node.parentNode && isTerminalNode(node) && node.source !== undefined)
      setDataProperty(
        ensureLoadContainer(output, node.parentNode),
        node.name,
        structuredClone(node.source),
      );
  return output;
};

/**
 * Re-create a container omitted from the output so a stored descendant can be loaded.
 * @param output - Mutable fresh load data
 * @param node - Live container that owns the source
 * @returns The existing or newly created container in the load data
 */
const ensureLoadContainer = (output: object, node: FieldNode): object => {
  if (!node.parentNode) return output;
  const owner = ensureLoadContainer(output, node.parentNode);
  const existing = getDataProperty(owner, node.name);
  if (isObject(existing)) return existing;
  const container = isArray(node.value) ? [] : {};
  setDataProperty(owner, node.name, container);
  return container;
};
