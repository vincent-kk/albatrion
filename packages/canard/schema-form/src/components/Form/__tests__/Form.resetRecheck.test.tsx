import { createRef, useState } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { ValidationMode } from '@/schema-form/core';

import { FormCore, type FormHandle } from '../components/FormCore';

afterEach(cleanup);

it.each([
  ['same schema', false, false],
  ['regenerated', true, false],
  ['validator', false, true],
] as const)(
  'WRITE-044 commit re-check resets to the committed defaults (%s)',
  (_, replacement, changeValidator) => {
    const ref = createRef<FormHandle>();
    const schema = {
      type: 'object',
      properties: { a: { type: 'string' } },
    } as const;
    let setDefault!: (value: { a: string }) => void;
    const firstValidator = {
      compile: () => () => null,
      compileGuard: () => () => true,
    };
    const secondValidator = { ...firstValidator };
    const App = () => {
      const [defaultValue, updateDefault] = useState({ a: '1' });
      setDefault = updateDefault;
      const jsonSchema =
        replacement && defaultValue.a === '2'
          ? { ...schema, title: 'replacement' }
          : schema;
      const validatorFactory = changeValidator
        ? defaultValue.a === '2'
          ? secondValidator
          : firstValidator
        : undefined;
      return (
        <FormCore
          ref={ref}
          jsonSchema={jsonSchema}
          defaultValue={defaultValue}
          validatorFactory={validatorFactory}
          validationMode={ValidationMode.None}
        >
          <span />
        </FormCore>
      );
    };
    render(<App />);
    const original = ref.current!.node;
    act(() => {
      setDefault({ a: '2' });
      ref.current!.reset();
    });
    expect(ref.current!.getValue()).toEqual({ a: '2' });
    expect(ref.current!.node === original).toBe(
      !replacement && !changeValidator,
    );
  },
);

it.each([false, true])(
  'WRITE-015 reset fills defaults and keeps the root only for the same schema (replacement: %s)',
  (replacement) => {
    const ref = createRef<FormHandle>();
    const schema = {
      type: 'object',
      properties: { filled: { type: 'string', default: 'automatic' } },
    } as const;
    const form = (jsonSchema: typeof schema & { title?: string }) => (
      <FormCore
        ref={ref}
        jsonSchema={jsonSchema}
        defaultValue={{}}
        validationMode={ValidationMode.None}
      >
        <span />
      </FormCore>
    );
    const view = render(form(schema));
    const original = ref.current!.node;
    act(() => ref.current!.findNode('/filled')!.setValue('edited'));
    view.rerender(
      form(replacement ? { ...schema, title: 'replacement' } : schema),
    );
    expect(ref.current!.getValue()).toEqual({ filled: 'edited' });
    act(() => ref.current!.reset());
    expect(ref.current!.getValue()).toEqual({ filled: 'automatic' });
    expect(ref.current!.node === original).toBe(!replacement);
  },
);
