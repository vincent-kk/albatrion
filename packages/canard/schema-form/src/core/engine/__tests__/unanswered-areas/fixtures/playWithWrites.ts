import { SetValueOption } from '@/schema-form/core/surface';

import { type Form, type InputReading, playForm } from './playForm';

/** What a form shows with a function that only returns its argument, and with one that writes to the form too. */
export interface WrittenPlay {
  readonly wanted: readonly InputReading[];
  readonly given: readonly InputReading[];
  /** The writes the function tried. One that is not refused shows in `given`. */
  readonly writes: number;
}

/**
 * Play a form twice: `@.pass` returns its argument, and the second time it tries to write to the form first.
 * @param form - A form with the unrelated fields, whose expressions call `pass`.
 * @param isWriting - Tells whether a call writes.
 * @returns Both plays, or the refusal of a form that does not open.
 */
export function playWithWrites(
  form: Form,
  isWriting: () => boolean,
): WrittenPlay | string {
  let writes = 0;
  const createWriter = (root: any) => (value: unknown) => {
    // No field can be found before the first input has settled.
    const field = root.find('/unrelatedNumber');
    if (!field || !isWriting()) return value;
    field.setValue(9);
    root.setValue({ unrelatedRows: [{ x: 1 }] }, SetValueOption.Merge);
    writes += 2;
    return value;
  };
  const wanted = playForm(form, () => ({ pass: (value: unknown) => value }));
  if (typeof wanted === 'string') return wanted;
  const given = playForm(form, (root) => ({ pass: createWriter(root) }));
  if (typeof given === 'string') return given;
  return { wanted, given, writes };
}
