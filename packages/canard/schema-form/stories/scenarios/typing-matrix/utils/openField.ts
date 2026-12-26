import type { FieldHandle, Step } from '../types';

/**
 * Start a cell with a real click, a keyboard caret move and an identity mark.
 * @param handle - A rendered field handle in the initial state.
 * @param offset - Optional absolute caret offset.
 * @returns The common initial steps for an editable text field.
 */
export function openField(handle: FieldHandle, offset?: number): Step[] {
  return [
    { step: 'focus', handle },
    ...(offset === undefined ? [] : [{ step: 'caret', offset } as const]),
    { step: 'mark' },
  ];
}
