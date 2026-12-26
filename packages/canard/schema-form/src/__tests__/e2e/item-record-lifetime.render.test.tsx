import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  FormWarningCode,
  type JSONSchema,
  ValidationMode,
} from '@/schema-form';

import { step } from '../../core/engine/__tests__/step-reference/step';

afterEach(cleanup);

/** Render the same child layout for either selected array declaration. */
const List = ({ ChildFields }: FieldInputProps) =>
  ChildFields.map((Child) => <Child key={Child.key} />);

it.each([
  {
    kind: 'number',
    title: 'keeps the focused item input across nullability changes',
  },
  {
    kind: 'string',
    title:
      'refuses a retired item input callback and keeps the sibling mounted',
  },
] as const)('$title', ({ kind }) => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      sibling: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: './on' },
        properties: { list: { type: 'array', items: { type: 'number' } } },
      },
      {
        controls: { active: '!./on' },
        properties: {
          list:
            kind === 'number'
              ? {
                  type: 'array',
                  items: { type: ['number', 'null'] },
                }
              : {
                  type: 'array',
                  items: { type: 'string', default: 'entered' },
                },
        },
      },
    ],
  } satisfies JSONSchema;
  let onChange: FieldInputProps['onChange'] | undefined;
  const Input = ({ path, value, onChange: change }: FieldInputProps) => {
    if (path === '/list/0') onChange = change;
    return (
      <input
        aria-label={path}
        value={String(value ?? '')}
        onChange={(event) => change(event.currentTarget.value)}
      />
    );
  };
  const ref = createRef<FormHandle>();
  const report = vi.fn();
  const value = { on: true, sibling: 'same', list: [2] };
  let reference = step(schema, undefined, { kind: 'load', value });
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={value}
      fieldInputMap={{ '/list': List, '/list/0': Input, '/sibling': Input }}
      validationMode={ValidationMode.None}
      onError={report}
    />,
  );
  const input = view.getByLabelText('/list/0');
  const sibling = view.getByLabelText('/sibling');
  const held = ref.current!.findNode('/list/0')!;
  const staleChange = onChange!;
  const instance = reference.readings.get('/list/0')!.instance;
  expect(ref.current!.getValue()).toEqual(reference.readings.get('')?.output);
  act(() => input.focus());

  act(() => ref.current!.findNode('/on')!.setValue(false));
  reference = step(schema, reference.state, { path: '/on', value: false });
  // An item that changes its type keeps its source, which the step reference does not know.
  const switched =
    kind === 'string'
      ? { on: false, sibling: 'same', list: ['2'] }
      : reference.readings.get('')?.output;
  expect(ref.current!.getValue()).toEqual(switched);
  expect(view.getByLabelText('/sibling')).toBe(sibling);
  if (kind === 'number') {
    expect(view.getByLabelText('/list/0')).toBe(input);
    expect(document.activeElement).toBe(input);
    act(() => ref.current!.findNode('/on')!.setValue(true));
    reference = step(schema, reference.state, { path: '/on', value: true });
    expect(ref.current!.getValue()).toEqual(reference.readings.get('')?.output);
    expect(view.getByLabelText('/list/0')).toBe(input);
    expect(document.activeElement).toBe(input);
    act(() => held.setValue(19));
    reference = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: 19,
    });
    expect(ref.current!.getValue()).toEqual(reference.readings.get('')?.output);
  } else {
    expect(view.getByLabelText('/list/0')).not.toBe(input);
    expect(Reflect.get(held, 'isDetached')).toBe(true);
    report.mockClear();
    const updater = vi.fn(() => 19);
    act(() => staleChange(updater));
    reference = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: 19,
    });
    expect(ref.current!.getValue()).toEqual(switched);
    expect(updater).not.toHaveBeenCalled();
    expect(reference.warnings).toEqual(['detached-write']);
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        code: FormWarningCode.DetachedNodeWrite,
        path: '/list/0',
      }),
    );
  }
});
