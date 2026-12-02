import type { FormHandle } from '../../../../src';
import type { Cell, MarkedFields } from '../types';
import { findInput } from './findInput';

/**
 * Remember DOM and node references without changing focus or selection.
 * @param root - Instrument root.
 * @param form - Mounted Form handle, when a cell is selected.
 * @param cell - Handles to remember along with the focused element.
 * @returns A snapshot compared by reference in subsequent probes.
 */
export function markFields(
  root: HTMLElement,
  form: FormHandle | null,
  cell?: Cell,
): MarkedFields {
  const marked: MarkedFields = {
    focused: root.ownerDocument.activeElement,
    elements: new Map(),
    nodes: new Map(),
  };
  for (const handle of cell?.handles ?? []) {
    const input = findInput(root, handle);
    if (input) marked.elements.set(handle, input);
    const node = form?.findNode(handle);
    if (node) marked.nodes.set(handle, node);
  }
  return marked;
}
