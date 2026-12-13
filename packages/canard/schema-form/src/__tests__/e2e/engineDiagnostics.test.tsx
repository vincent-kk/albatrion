import { createRef } from 'react';

import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, FormErrorCode, type FormHandle } from '../../index';

afterEach(() => vi.unstubAllGlobals());

it('reports a recurring collection expression failure until reset', () => {
  const handle = createRef<FormHandle>();
  render(
    <Form
      ref={handle}
      jsonSchema={{
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: { type: 'number' },
            options: { omitEmpty: true },
          },
          count: { type: 'number', controls: { derived: '(../items).length' } },
          other: { type: 'string' },
        },
      }}
      defaultValue={{ items: [1, 2] }}
    >
      {() => null}
    </Form>,
  );
  const root = handle.current!.node!;
  expect(root.find('/count')!.value).toBe(2);
  expect(() => act(() => root.find('/items')!.setValue([]))).toThrow();
  expect(root.diagnostics.status).toBe('degraded');
  expect(() => act(() => root.find('/other')!.setValue('unrelated'))).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  expect(root.diagnostics.status).toBe('degraded');
  act(() => handle.current!.reset());
  expect(root.diagnostics.status).toBe('stable');
  expect(root.find('/count')!.value).toBe(2);
});
