import { StrictMode, createRef } from 'react';

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  Form,
  FormErrorCode,
  type FormHandle,
  ValidationMode,
} from '../../index';
import { observeErrorSink } from '../helpers/observeErrorSink';

afterEach(cleanup);

it.each([false, true])(
  'shows the field of a readOnly expression that throws at the mount and reports it once (StrictMode: %s)',
  (isStrict) => {
    const sink = observeErrorSink();
    const onError = vi.fn();
    const handle = createRef<FormHandle>();
    const form = (
      <Form
        ref={handle}
        onError={onError}
        validationMode={ValidationMode.None}
        defaultValue={{ discount: 5 }}
        jsonSchema={{
          type: 'object',
          properties: {
            discount: {
              type: 'number',
              controls: { readOnly: '@.user.plan.tier !== "pro"' },
            },
          },
        }}
      />
    );
    const view = render(isStrict ? <StrictMode>{form}</StrictMode> : form);
    const field = view.container.querySelector('[data-path="/discount"]');
    expect(field?.querySelector('input')?.readOnly).toBe(false);
    expect(handle.current?.getValue()).toEqual({ discount: 5 });
    expect(onError).toHaveBeenCalledTimes(1);
    const [record] = onError.mock.calls[0];
    expect(record).toMatchObject({
      code: FormErrorCode.ExpressionThrew,
      level: 'error',
      origin: 'load',
      path: '/discount',
    });
    // Nothing is thrown, so the host hears nothing beside the observer.
    expect(sink.errors()).toEqual([]);
  },
);

it('prints it once in development where the form has no onError', () => {
  const sink = observeErrorSink();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <Form
      validationMode={ValidationMode.None}
      jsonSchema={{
        type: 'object',
        properties: {
          name: { type: 'string', controls: { visible: '@.user.name' } },
        },
      }}
    />,
  );
  expect(warn.mock.calls).toEqual([
    [
      'State key expression failed at #/properties/name/controls/visible',
      expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
    ],
  ]);
  expect(sink.errors()).toEqual([]);
  warn.mockRestore();
});
