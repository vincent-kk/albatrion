import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  Form,
  type FormHandle,
  SetValueOption,
  ValidationMode,
} from '../../index';

afterEach(cleanup);

it('a Form batch leaves the value a hidden field retains alone', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      box: {
        type: 'object',
        properties: {
          held: {
            type: 'object',
            controls: { active: '/open === true' },
            properties: {
              a: { type: 'string' },
              b: { type: 'string' },
            },
          },
        },
      },
    },
  } as const;
  const ref = createRef<FormHandle<typeof schema>>();
  render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{
        open: false,
        box: { held: { a: 'loaded', b: 'loaded' } },
      }}
      validationMode={ValidationMode.None}
    />,
  );
  act(() => {
    const root = ref.current!.node!;
    root.batch(() => {
      root.find('/box')!.setValue({ held: { a: 'user entry' } });
      root.setValue(
        { box: { held: { b: 'later entry' } } },
        SetValueOption.Merge,
      );
    });
    root.find('/open')!.setValue(true);
  });
  // What was written while the field was hidden were undeclared keys; the field returns with the value it retained.
  expect(ref.current!.getValue()).toEqual({
    open: true,
    box: { held: { a: 'loaded', b: 'loaded' } },
  });
});
