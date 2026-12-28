import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ErrorVisibility, type FieldInputProps } from '@/schema-form/types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Only the target input definition renders this marker. */
const TargetInput = ({ placeholder }: FieldInputProps & { placeholder?: string }) => (
  <input data-testid="target" placeholder={placeholder} />
);

it('uses the target input type with the placeholder supplied beside the reference', () => {
  const view = render(
    <Form
      jsonSchema={{
        type: 'object',
        $defs: { base: { type: 'string', presentation: { inputType: 'target' } } },
        properties: {
          field: {
            $ref: '#/$defs/base',
            presentation: { FieldInputProps: { placeholder: 'from the use' } },
          },
        },
      }}
      fieldInputDefinitions={[{ test: { inputType: 'target' }, Component: TargetInput }]}
    />,
  );
  expect(view.getByTestId('target').getAttribute('placeholder')).toBe('from the use');
});

it('uses the nested reference at the outer use to choose the input', () => {
  const view = render(
    <Form
      jsonSchema={{
        type: 'object',
        $defs: {
          h: {
            type: 'object',
            properties: {
              f: {
                type: 'string',
                presentation: { inputType: 'other', FieldInputProps: { placeholder: 'inherited' } },
              },
            },
          },
          d: { type: 'string', presentation: { inputType: 'target' } },
        },
        properties: {
          o: { $ref: '#/$defs/h', properties: { f: { $ref: '#/$defs/d' } } },
        },
      }}
      defaultValue={{ o: { f: 'value' } }}
      fieldInputDefinitions={[{ test: { inputType: 'target' }, Component: TargetInput }]}
    />,
  );
  expect(view.getByTestId('target').getAttribute('placeholder')).toBe('inherited');
});

it('keeps the selected input when a piece changes only its props and then leaves', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          field: {
            type: 'string',
            presentation: { inputType: 'target', FieldInputProps: { placeholder: 'base' } },
          },
        },
        allOf: [{
          controls: { active: '/flag === true' },
          properties: { field: { presentation: { FieldInputProps: { placeholder: 'piece' } } } },
        }],
      }}
      defaultValue={{ flag: false, field: 'value' }}
      fieldInputDefinitions={[{ test: { inputType: 'target' }, Component: TargetInput }]}
    />,
  );
  const placeholder = () => view.getByTestId('target').getAttribute('placeholder');
  const flag = ref.current!.findNode('/flag')!;
  expect(placeholder()).toBe('base');
  act(() => flag.setValue(true));
  expect(placeholder()).toBe('piece');
  act(() => flag.setValue(false));
  expect(placeholder()).toBe('base');
});

it('REACT-012 changes input selection when an active fragment changes only presentation', () => {
  const ref = createRef<FormHandle>();
  const Plain = () => <span>plain-input</span>;
  const Mail = () => <span>mail-input</span>;
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          field: {
            type: 'string',
            allOf: [
              {
                controls: { active: '#/flag' },
                presentation: { inputType: 'mail' },
              },
            ],
          },
        },
      }}
      defaultValue={{ flag: false, field: 'a' }}
      fieldInputDefinitions={[
        { test: { inputType: 'mail' }, Component: Mail },
        { test: { type: 'string' }, Component: Plain },
      ]}
    />,
  );
  const field = ref.current!.findNode('/field');
  expect(view.container.textContent).toContain('plain-input');
  act(() => ref.current!.findNode('/flag')!.setValue(true));
  expect(ref.current!.findNode('/field')).toBe(field);
  expect(view.container.textContent).toContain('mail-input');
});

it('ERROR-112 REACT-010 isolates a field formatter failure with the field path', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const ref = createRef<FormHandle>();
  const error = new Error('formatter');
  const onError = vi.fn();
  const view = render(
    <Form
      ref={ref}
      onError={onError}
      errorVisibility={ErrorVisibility.Always}
      jsonSchema={{
        type: 'object',
        properties: { bad: { type: 'string' }, good: { type: 'string' } },
      }}
      errors={[{ dataPath: '/bad', keyword: 'external', message: 'bad' }]}
      formatError={(_issue, node) => {
        if (node.path === '/bad') throw error;
        return null;
      }}
    />,
  );
  expect(ref.current!.node).toBeDefined();
  expect(view.container.querySelector('input[name="good"]')).not.toBeNull();
  expect(
    onError.mock.calls.find(([record]) => record.error === error)?.[0],
  ).toMatchObject({ path: '/bad', componentStack: expect.any(String) });
});
