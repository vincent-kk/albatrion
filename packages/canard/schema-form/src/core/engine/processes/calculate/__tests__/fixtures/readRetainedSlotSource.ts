import { isTestFieldNode } from '../../../../../__tests__/fixtures/testFieldNode';
import type { BlueprintChildEntry } from '../../../../structures/blueprint';

/** Read the retained source exposed by the owner of an inactive address. */
export function readRetainedSlotSource(
  root: unknown,
  path: string,
  token?: string,
): unknown {
  if (!isTestFieldNode(root)) throw new Error('Expected a node runtime record');
  if (token !== undefined)
    throw new Error('Settlement observation unavailable: inactive storage owner kind');
  return root.rootNode.__inactiveValues__?.find((entry) => entry.path === path)?.value;
}

/** Ask whether the public inactive listing carries a source at this address. */
export function hasRetainedSlotOwnSource(
  root: unknown,
  path: string,
  token?: string,
): boolean {
  return readRetainedSlotSource(root, path, token) !== undefined;
}

/** Signal that published inactive entries carry values and paths, with no template binding. */
export function readRetainedSlotEntry(
  root: unknown,
  path: string,
  token?: string,
): BlueprintChildEntry | undefined {
  const value = readRetainedSlotSource(root, path, token);
  if (value !== undefined)
    throw new Error('Settlement observation unavailable: inactive storage blueprint edge');
  return undefined;
}
