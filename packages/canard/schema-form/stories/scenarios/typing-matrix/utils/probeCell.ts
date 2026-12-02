import { FieldNodeState, type FormHandle } from '../../../../src';
import type { Cell, MarkedFields, Probe } from '../types';
import { findInput } from './findInput';

/**
 * Sample the actual active element and the public node state without flushing React.
 * @param root - Instrument root containing the active cell.
 * @param form - Mounted Form handle.
 * @param cell - Handles exposed by the current cell.
 * @param marked - Field identity snapshot from the last mark, if present.
 * @param errors - Console errors reported while this cell is mounted.
 * @returns Fresh data suitable for serialization.
 */
export function probeCell(
  root: HTMLElement,
  form: FormHandle | null,
  cell: Cell | undefined,
  marked: MarkedFields | undefined,
  errors: readonly string[],
): Probe {
  const activeElement = root.ownerDocument.activeElement;
  const probe: Probe = {
    focused: null,
    sameAsMarked: marked?.focused != null && marked.focused === activeElement,
    selectionStart: null,
    selectionEnd: null,
    texts: {},
    readings: {},
    sources: {},
    touched: {},
    active: {},
    visible: {},
    readOnly: {},
    disabled: {},
    sameElements: {},
    sameNodes: {},
    badInput: {},
    minLengths: {},
    value: form?.getValue() ?? null,
    errors: [...errors],
  };
  for (const handle of cell?.handles ?? []) {
    const node = form?.findNode(handle);
    const input = findInput(root, handle);
    if (input && input === activeElement) {
      probe.focused = handle;
      probe.selectionStart = input.selectionStart;
      probe.selectionEnd = input.selectionEnd;
    }
    probe.texts[handle] = input?.value ?? null;
    probe.readings[handle] = node?.value ?? null;
    probe.sources[handle] = node?.source ?? null;
    probe.touched[handle] = node
      ? Boolean(node.state[FieldNodeState.Touched])
      : null;
    probe.active[handle] = node?.isActive ?? false;
    probe.visible[handle] = node?.isVisible ?? false;
    probe.readOnly[handle] = input?.readOnly ?? null;
    probe.disabled[handle] = input?.disabled ?? null;
    probe.badInput[handle] = input?.validity.badInput ?? null;
    const schema = node?.jsonSchema;
    probe.minLengths[handle] =
      typeof schema === 'object' && typeof schema.minLength === 'number'
        ? schema.minLength
        : null;
    probe.sameElements[handle] =
      !!input && input === marked?.elements.get(handle);
    probe.sameNodes[handle] = !!node && node === marked?.nodes.get(handle);
  }
  return probe;
}
