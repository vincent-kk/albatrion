import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isTestFieldNode } from '../../../../../__tests__/fixtures/testFieldNode';
import type { BlueprintChildEntry } from '../../../../structures/blueprint';

/**
 * Read the source kept at an inactive address. The engine lists each outermost inactive address with everything it
 * keeps, so an address below one is read from the listed value.
 * @param root - A node of the form.
 * @param path - The address.
 * @param _kind - The kind of the former store that held the source. An address keeps one source whatever its kind.
 * @returns The kept source, or undefined when the address keeps none or is active.
 */
export function readRetainedSlotSource(
  root: unknown,
  path: string,
  _kind?: string,
): unknown {
  if (!isTestFieldNode(root)) throw new Error('Expected a node runtime record');
  const entry = root.rootNode.__inactiveValues__?.find(
    (listed) => path === listed.path || path.startsWith(listed.path + '/'),
  );
  if (!entry) return undefined;
  return path
    .slice(entry.path.length)
    .split('/')
    .slice(1)
    .reduce<unknown>((value, step) => {
      const key = step.replace(/~1/g, '/').replace(/~0/g, '~');
      return value != null && hasOwnProperty(value, key)
        ? Reflect.get(Object(value), key)
        : undefined;
    }, entry.value);
}

/** Ask whether the public inactive listing carries a source at this address. */
export function hasRetainedSlotOwnSource(
  root: unknown,
  path: string,
  kind?: string,
): boolean {
  return readRetainedSlotSource(root, path, kind) !== undefined;
}

/** Signal that published inactive entries carry values and paths, with no template binding. */
export function readRetainedSlotEntry(
  root: unknown,
  path: string,
  token?: string,
): BlueprintChildEntry | undefined {
  const value = readRetainedSlotSource(root, path, token);
  if (value !== undefined)
    throw new Error(
      'Settlement observation unavailable: inactive storage blueprint edge',
    );
  return undefined;
}
