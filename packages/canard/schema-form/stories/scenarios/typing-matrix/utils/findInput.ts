import type { FieldHandle } from '../types';

/**
 * Read the native control bound to a cell handle beneath its own Form.
 * @param root - Mounted instrument root.
 * @param handle - Current address, including the index after a move.
 * @returns The native input or null if the handle has no rendered input.
 */
export function findInput(
  root: HTMLElement,
  handle: FieldHandle,
): HTMLInputElement | null {
  return root.querySelector<HTMLInputElement>(
    `[data-testid="${CSS.escape(handle)}"] input`,
  );
}
