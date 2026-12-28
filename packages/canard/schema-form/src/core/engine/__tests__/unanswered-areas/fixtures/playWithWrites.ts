import { SetValueOption } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { type Form, type InputReading, playForm } from './playForm';

/** What a form shows with a function that only returns its argument, and with one that writes to the form too. */
export interface WrittenPlay {
  readonly wanted: readonly InputReading[];
  /** Without the reports of refused writes, which `reported` holds. */
  readonly given: readonly InputReading[];
  /** The addresses the function wrote to in each input, each once. A write that is not refused shows in `given`. */
  readonly written: readonly (readonly string[])[];
  /** The addresses each input reported a refused write to, each once. */
  readonly reported: readonly (readonly (string | undefined)[])[];
}

/**
 * Play a form twice: `@.pass` returns its argument, and the second time it tries to write to the form first.
 * @param form - A form with the unrelated fields, whose expressions call `pass`.
 * @param isWriting - Tells whether a call writes.
 * @returns Both plays, or the refusal of a form that does not open.
 * @throws Error when the form opens only with the function that does not write.
 */
export function playWithWrites(
  form: Form,
  isWriting: () => boolean,
): WrittenPlay | string {
  const written: string[][] = [];
  const targets = new Set<string>();
  const createWriter = (readRoot: () => any) => (value: unknown) => {
    if (!isWriting()) return value;
    const root = readRoot();
    root.setValue({ unrelatedRows: [{ x: 1 }] }, SetValueOption.Merge);
    targets.add(root.path);
    // No field can be found before the first operation has settled.
    const field = root.find('/unrelatedNumber');
    if (!field) return value;
    field.setValue(9);
    targets.add(field.path);
    return value;
  };
  const wanted = playForm(form, () => ({ pass: (value: unknown) => value }));
  if (typeof wanted === 'string') return wanted;
  const given = playForm(
    form,
    (readRoot) => ({ pass: createWriter(readRoot) }),
    () => {
      written.push([...targets].sort());
      targets.clear();
    },
  );
  if (typeof given === 'string') throw new Error(given);
  const isRefusal = ({ code }: InputReading['reports'][number]): boolean =>
    code === FormErrorCode.WriteInObserver;
  return {
    wanted,
    given: given.map(({ reports, ...reading }) => ({
      ...reading,
      reports: reports.filter((report) => !isRefusal(report)),
    })),
    written,
    // An input can run several expressions that write, and each reports its refused writes.
    reported: given.map(({ reports }) =>
      [...new Set(reports.filter(isRefusal).map(({ path }) => path))].sort(),
    ),
  };
}
