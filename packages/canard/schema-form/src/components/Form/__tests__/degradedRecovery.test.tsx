import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { ValidationMode } from '@/schema-form/core';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { FormCore, type FormHandle } from '../components/FormCore';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** An expression that throws while `user` is missing. */
const READS_USER = '(../user).name === "Kim"';

it.each([
  ['active', READS_USER, 'kept', 'kept'],
  ['visible', READS_USER, 'kept', 'kept'],
  // A field that opens with a value does not run its formula, so this one opens without.
  ['derived', '(../user).name', undefined, 'Kim'],
] as const)(
  'accepts a submission again once a write lets a throwing %s expression return',
  async (control, expression, note, submitted) => {
    vi.stubGlobal('reportError', vi.fn());
    const ref = createRef<FormHandle>();
    const onError = vi.fn();
    const onSubmit = vi.fn();
    render(
      <FormCore
        ref={ref}
        jsonSchema={
          {
            type: 'object',
            properties: {
              user: {
                type: 'object',
                properties: { name: { type: 'string' } },
              },
              other: { type: 'number' },
              note: { type: 'string', controls: { [control]: expression } },
            },
          } as JSONSchema
        }
        defaultValue={{ note }}
        onError={onError}
        onSubmit={onSubmit}
        validationMode={ValidationMode.None}
      >
        <span />
      </FormCore>,
    );
    const form = ref.current!;
    const status = () => form.node?.diagnostics.status;
    const write = (path: string, value: unknown) =>
      act(async () => {
        (form.findNode(path) as any).setValue(value);
      });
    expect(status()).toBe('degraded');
    await expect(form.submit()).rejects.toMatchObject({
      code: FormErrorCode.SubmitWhileDegraded,
    });

    // The expression runs again with the next input and still throws.
    onError.mockClear();
    await expect(write('/other', 1)).rejects.toMatchObject({
      code: FormErrorCode.ExpressionThrew,
    });
    expect(onError).toHaveBeenCalled();
    expect(status()).toBe('degraded');

    await write('/user', { name: 'Kim' });
    expect(status()).toBe('stable');
    await act(() => form.submit());
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]![0]).toEqual({
      user: { name: 'Kim' },
      other: 1,
      note: submitted,
    });
  },
);

it('accepts a submission without a conflicting field once an unrelated write succeeds', async () => {
  vi.stubGlobal('reportError', vi.fn());
  const ref = createRef<FormHandle>();
  const onSubmit = vi.fn();
  const declare = (gate: string, type: 'number' | 'string') => ({
    controls: { active: gate },
    properties: { shared: { type } },
  });
  render(
    <FormCore
      ref={ref}
      jsonSchema={
        {
          type: 'object',
          properties: {
            first: { type: 'boolean' },
            second: { type: 'boolean' },
            other: { type: 'number' },
          },
          allOf: [declare('./first', 'number'), declare('./second', 'string')],
        } as JSONSchema
      }
      defaultValue={{ first: true, second: true, shared: 3 }}
      onError={vi.fn()}
      onSubmit={onSubmit}
      validationMode={ValidationMode.None}
    >
      <span />
    </FormCore>,
  );
  const form = ref.current!;
  await expect(form.submit()).rejects.toMatchObject({
    code: FormErrorCode.SubmitWhileDegraded,
  });
  await act(async () => {
    (form.findNode('/other') as any).setValue(1);
  });
  expect(form.node?.diagnostics.status).toBe('stable');
  expect(form.findNode('/shared')?.isMisfit).toBe(true);
  await act(() => form.submit());
  expect(onSubmit.mock.calls[0]![0]).toEqual({
    first: true,
    second: true,
    other: 1,
  });
});
