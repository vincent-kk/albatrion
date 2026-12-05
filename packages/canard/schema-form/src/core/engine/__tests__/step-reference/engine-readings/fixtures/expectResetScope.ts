import { expect } from 'vitest';

import { collectFieldNodes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';
import type { FieldNode } from '@/schema-form/core/surface';

/**
 * Compare the live scope, its inactive sources and interaction flags with a fresh load.
 * @param root - Form containing the reset scope.
 * @param fresh - Independently loaded form containing the original data.
 * @param path - Current scope in both forms.
 */
export function expectResetScope(
  root: FieldNode,
  fresh: FieldNode,
  path: string,
): void {
  const actual = root.find(path);
  const expected = fresh.find(path);
  if (!actual || !expected) throw Error('Expected live scope at ' + path);
  expect(collectFieldNodes(actual).map(readNode)).toEqual(
    collectFieldNodes(expected).map(readNode),
  );
}

/**
 * Capture public readings a scoped load must initialize.
 * @param node - Occurrence in either scope.
 * @returns Value, output, retained sources and interaction readings keyed by path.
 */
function readNode(node: FieldNode) {
  return {
    path: node.path,
    value: node.value,
    output: node.outputValue,
    inactive: node.inactiveValues,
    edited: node.isEdited,
    touched: node.isTouched,
  };
}
