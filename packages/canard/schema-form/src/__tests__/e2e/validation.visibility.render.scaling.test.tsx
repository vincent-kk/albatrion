import { createRef, useLayoutEffect } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { FieldNodeState, useFieldErrors } from '@/schema-form';
import { type FieldInputProps, Form, type FormHandle } from '@/schema-form';

import { settleValidation } from '../helpers/settleValidation';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('IR-6 one settled delivery in 2000 fields rerenders only the holding leaf displays', async () => {
  const ref = createRef<FormHandle>();
  const counts = new Map<string, number>();
  const CountingInput = ({ node, ChildFields }: FieldInputProps) => {
    const { errorVisible } = useFieldErrors(node);

    useLayoutEffect(() => {
      counts.set(node.path, (counts.get(node.path) ?? 0) + 1);
    });
    return ChildFields.length ? (
      <>
        {ChildFields.map((Child) => (
          <Child key={Child.key} />
        ))}
      </>
    ) : (
      <span data-testid={node.path}>{String(errorVisible)}</span>
    );
  };
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: 2000 }, (_, index) => [
            'f' + index,
            { type: 'string' },
          ]),
        ),
      }}
      fieldInputDefinitions={[{ test: () => true, Component: CountingInput }]}
      validatorFactory={{
        compile: () => () => [{ dataPath: '/f0', message: 'invalid' }],
        compileGuard: () => () => true,
      }}
    />,
  );
  await settleValidation(() => ref.current?.node);
  act(() => {
    const leaf = ref.current!.findNode('/f0')!;
    leaf.setValue('new');
    leaf.setState({ [FieldNodeState.ErrorVisibility]: true });
  });
  counts.clear();
  await settleValidation(() => ref.current?.node);
  expect(counts.get('/f0')).toBe(1);
  expect(
    [...counts.keys()].filter((path) => path !== '' && path !== '/f0'),
  ).toEqual([]);
});
