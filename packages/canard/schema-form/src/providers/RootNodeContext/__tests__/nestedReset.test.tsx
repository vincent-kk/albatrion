import { StrictMode, createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';

afterEach(cleanup);

it.each([false, true])(
  'settles a same-root reset between writes inside onChange (StrictMode: %s)',
  (strict) => {
    const ref = createRef<FormHandle>();
    let armed = false;
    let afterReset: unknown;
    const schema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    } as const;
    const defaults = { source: 'seed', target: 'raw' };
    const App = () => (
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={defaults}
        validationMode={ValidationMode.None}
        onChange={() => {
          if (!armed) return;
          armed = false;
          ref.current!.findNode('/source')!.setValue('nested');
          ref.current!.reset();
          afterReset = ref.current!.getValue();
          ref.current!.findNode('/source')!.setValue('last-in-outer');
        }}
      >
        <span />
      </Form>
    );
    render(
      strict ? (
        <StrictMode>
          <App />
        </StrictMode>
      ) : (
        <App />
      ),
    );
    const root = ref.current!.node;
    expect(ref.current!.getValue()).toEqual({ source: 'seed', target: 'raw' });
    armed = true;
    act(() => ref.current!.findNode('/source')!.setValue('outer'));
    expect(ref.current!.node).toBe(root);
    expect(afterReset).toEqual({ source: 'seed', target: 'raw' });
    expect(ref.current!.getValue()).toEqual({
      source: 'last-in-outer',
      target: 'last-in-outer',
    });
    act(() => ref.current!.findNode('/source')!.setValue('after-outer'));
    expect(ref.current!.getValue()).toEqual({
      source: 'after-outer',
      target: 'after-outer',
    });
  },
);
