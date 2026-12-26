import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  type FieldNode,
  mountFieldNode,
  setContext,
} from '@/schema-form/core/surface';
import { FormErrorCode, type FormErrorRecord } from '@/schema-form/errors';

const number = { type: 'number' } as const;

/**
 * Build a form with a source `a`, a target `c` and one field a function decides.
 * @param b - The declaration of `b`, whose expression calls `@.hook`.
 * @param more - Keywords of the root.
 * @param isGuarded - Whether the form has a validator, whose `if` guard calls the function too.
 * @returns The form, the warnings it reported and a setter for what the function does.
 */
const makeHookedForm = (b: object, more: object = {}, isGuarded = false) => {
  const report = vi.fn<(record: FormErrorRecord) => void>();
  let hook = (): void => {};
  const { root } = makeFieldNodeTree(
    {
      type: 'object',
      properties: { a: number, b: { ...number, ...b }, c: number },
      ...more,
    },
    {
      snapshot: { a: 1, b: 2, c: 3 },
      errorReporter: { hasConsumer: () => true, report },
      ...(isGuarded && {
        validator: {
          compile: () => () => [],
          compileGuard: () => () => {
            hook();
            return true;
          },
        },
      }),
    },
  );
  const form = root as FieldNode;
  setContext(form, {
    hook: (value: number) => {
      hook();
      return value;
    },
  });
  mountFieldNode(form);
  return {
    form,
    refusals: () =>
      report.mock.calls.filter(
        ([{ code }]) => code === FormErrorCode.WriteInObserver,
      ),
    setHook: (next: () => void) => {
      hook = next;
    },
  };
};

it.each<[string, object, object, boolean?]>([
  ['a formula', { controls: { derived: '@.hook(../a)' } }, {}],
  ['a presentation rule', { controls: { visible: '@.hook(../a) > 0' } }, {}],
  [
    'the validator of an if',
    {},
    { if: { properties: { a: { const: 7 } } }, then: { required: ['b'] } },
    true,
  ],
])(
  'keeps the input when a function called by %s writes to the form',
  (_, b, more, isGuarded) => {
    const { form, refusals, setHook } = makeHookedForm(b, more, isGuarded);
    const write = vi.fn(() => form.find('/c')!.setValue(5));
    setHook(write);
    form.find('/a')!.setValue(7);
    expect(write).toHaveBeenCalled();
    expect(form.outputValue).toMatchObject({ a: 7, c: 3 });
    expect(refusals()).toEqual([
      [expect.objectContaining({ level: 'warning', path: '/c' })],
    ]);
    setHook(() => {});
    form.find('/c')!.setValue(6);
    expect(form.outputValue).toMatchObject({ a: 7, c: 6 });
  },
);

it('lets an updater write before its own input starts', () => {
  const { form, refusals } = makeHookedForm({});
  form.find('/a')!.setValue((previous: unknown) => {
    form.find('/c')!.setValue(5);
    return Number(previous) + 1;
  });
  expect(form.outputValue).toEqual({ a: 2, b: 2, c: 5 });
  expect(refusals()).toEqual([]);
});
