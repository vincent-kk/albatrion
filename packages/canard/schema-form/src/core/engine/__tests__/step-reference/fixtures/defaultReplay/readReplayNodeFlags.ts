import type { FieldNode } from '@/schema-form/core/surface';

import { encodeReplayData } from './encodeReplayData';

/**
 * Record flags and output as read by holders of current nodes at selected addresses.
 * @param root - Mounted form whose current public nodes are queried
 * @param paths - Absolute paths supplied by the authored replay, including possibly absent nodes
 * @returns Rows keyed by the current node address, without crossing run-local identity domains
 */
export function readReplayNodeFlags(root: FieldNode, paths: readonly string[]) {
  return Object.fromEntries(paths.map((path) => {
    const node = path ? root.find(path) : root;
    return [path, node ? {
      active: node.isActive, visible: node.isVisible, readOnly: node.isReadOnly,
      disabled: node.isDisabled, output: encodeReplayData(node.outputValue),
    } : undefined];
  }));
}
