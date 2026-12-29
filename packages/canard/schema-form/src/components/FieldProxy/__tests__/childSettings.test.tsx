import { createRef, useEffect } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';
import type {
  ErrorMessageRendererProps,
  FieldRendererProps,
  LabelRendererProps,
} from '@/schema-form/types';

/** `x` has another title while `on` is 1, and nothing else in the form changes with it. */
const schema = {
  type: 'object',
  properties: {
    p: {
      type: 'object',
      title: 'P',
      properties: {
        on: { type: 'number' },
        x: {
          type: 'number',
          title: 'A',
          allOf: [{ controls: { active: '../on === 1' }, title: 'B' }],
        },
      },
    },
  },
} as const;

const counts = new Map<string, number>();
const count = (what: string) => counts.set(what, (counts.get(what) ?? 0) + 1);
const readCounts = () => {
  const read = Object.fromEntries([...counts].sort());
  counts.clear();
  return read;
};

const LabelPart = ({ path, jsonSchema }: LabelRendererProps) => {
  count('render label ' + path);
  useEffect(() => void count('mount label ' + path), [path]);
  const { title } = jsonSchema as { title?: string };
  return <span data-label={path}>{title}</span>;
};
const ErrorPart = ({ path }: ErrorMessageRendererProps) => {
  count('render error ' + path);
  useEffect(() => void count('mount error ' + path), [path]);
  return null;
};
const Renderer = ({ Input, Label, ErrorMessage }: FieldRendererProps) => (
  <>
    <Label />
    <Input />
    <ErrorMessage />
  </>
);

afterEach(() => {
  cleanup();
  counts.clear();
});

const open = (inputs: string[] = []) => {
  const ref = createRef<FormHandle>();
  const { container } = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ p: { on: 0, x: 1 } }}
      validationMode={ValidationMode.None}
      FieldRenderer={Renderer}
      LabelRenderer={LabelPart}
      ErrorMessageRenderer={ErrorPart}
      fieldInputDefinitions={[
        {
          test: ({ path }) => {
            inputs.push(path);
            return false;
          },
          Component: () => null,
        },
      ]}
    />,
  );
  const readTitle = (path: string) =>
    container.querySelector(`[data-label="${path}"]`)?.textContent;
  const set = (on: number) =>
    act(() => void ref.current!.findNode('/p/on')!.setValue(on));
  return { ref, readTitle, set };
};

it('keeps the label and the error part of a parent mounted when a child shows other settings', () => {
  const { readTitle, set } = open();
  expect(readTitle('/p/x')).toBe('A');
  readCounts();
  for (const [on, title] of [
    [1, 'B'],
    [0, 'A'],
  ] as const) {
    set(on);
    expect(readTitle('/p/x')).toBe(title);
    // The value of `on` changed as well, for which the parents render. Their parts do not.
    expect(readCounts()).toEqual({
      'mount error /p/x': 1,
      'mount label /p/x': 1,
      'render error /p/x': 1,
      'render label /p/x': 1,
    });
  }
});

it('chooses the input of a parent once, whatever a child shows', () => {
  const inputs: string[] = [];
  const { set } = open(inputs);
  inputs.length = 0;
  set(1);
  expect(inputs).toEqual(['/p/x']);
});

it('gives the renderer of a parent what the parent shows now', () => {
  const { ref, set } = open();
  set(1);
  const parent = ref.current!.findNode('/p')!;
  const child = ref.current!.findNode('/p/x')!;
  expect(parent.jsonSchema).toHaveProperty('properties.x', child.jsonSchema);
  expect(child.jsonSchema).toHaveProperty('title', 'B');
});
