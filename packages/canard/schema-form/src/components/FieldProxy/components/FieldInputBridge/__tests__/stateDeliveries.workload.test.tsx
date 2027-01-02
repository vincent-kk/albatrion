import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import type { FieldInputProps, InputRendererProps } from '@/schema-form/types';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('renders the root frame once when a pristine child receives its first edit', async () => {
  const ref = createRef<FormHandle>();
  const frames = vi.fn(({ children }: InputRendererProps) => (
    <section>{children}</section>
  ));
  const inputs = vi.fn(({ path, defaultValue, onChange }: FieldInputProps) => (
    <input
      id={path}
      defaultValue={defaultValue}
      onChange={(event) => onChange(event.target.value)}
    />
  ));
  const properties = Object.fromEntries(
    Array.from({ length: 200 }, (_, index) => [
      `field${index}`,
      { type: 'string' as const },
    ]),
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'object', properties }}
      InputRenderer={frames}
      fieldInputDefinitions={[{ test: { type: 'string' }, Component: inputs }]}
    />,
  );
  frames.mockClear();
  inputs.mockClear();
  await act(async () =>
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: 'a' },
    }),
  );
  const split = {
    root: frames.mock.calls.filter(([props]) => props.path === '').length,
    leaf: frames.mock.calls.filter(([props]) => props.path === '/field0')
      .length,
    allFrames: frames.mock.calls.length,
    inputs: inputs.mock.calls.length,
  };
  expect(ref.current!.findNode('/field0')!.value).toBe('a');
  expect(split).toEqual({ root: 1, leaf: 1, allFrames: 2, inputs: 1 });
});
