import { useState } from 'react';

import { screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { type FormHarness, renderForm } from '@/schema-form/__tests__/renderForm';
import type { FieldInputProps } from '@/schema-form/types';

let form: FormHarness;
afterEach(() => form?.unmount());

/** Count the mounts of an input, so that a remount shows in the document. */
let mounts = 0;
const createInput =
  (name: string) =>
  ({ value, nullable }: FieldInputProps) => {
    const [mount] = useState(() => ++mounts);
    return (
      <span data-testid={name} data-mount={mount} data-nullable={String(nullable)}>
        {JSON.stringify(value)}
      </span>
    );
  };
const WithEmpty = createInput('with-empty');
const Plain = createInput('plain');

const number = { type: 'number' };
const piece = { controls: { active: './s === 1' }, properties: { p: number } };

it.each([
  { name: 'written', p: { type: ['number', 'null'] } },
  { name: 'inferred', p: { enum: [1, 2] } },
])(
  'gives a field with a $name null another input while a piece without null applies, and only then',
  async ({ p }) => {
    form = await renderForm(
      { type: 'object', properties: { s: number, other: number }, allOf: [{ properties: { p } }, piece] } as never,
      {
        defaultValue: { s: 0, p: 1 },
        fieldInputDefinitions: [
          { test: ({ path, nullable }) => path === '/p' && nullable, controlled: true, Component: WithEmpty },
          { test: ({ path, nullable }) => path === '/p' && !nullable, controlled: true, Component: Plain },
        ],
      },
    );
    const read = () => {
      const shown = [...screen.queryAllByTestId('with-empty'), ...screen.queryAllByTestId('plain')];
      expect(shown).toHaveLength(1);
      const [{ dataset, textContent }] = shown;
      return { input: dataset.testid, nullable: dataset.nullable, mount: dataset.mount, value: textContent };
    };
    const node = form.node('/p');
    const start = read();
    expect(start).toMatchObject({ input: 'with-empty', nullable: 'true', value: '1' });

    await form.setValue({ s: 1, p: 1 });
    const narrowed = read();
    expect(narrowed).toMatchObject({ input: 'plain', nullable: 'false', value: '1' });
    expect(form.node('/p')).toBe(node);

    await form.setValue({ s: 1, p: 2 });
    await form.setValue({ s: 1, p: 2, other: 3 });
    expect(read()).toEqual({ ...narrowed, value: '2' });

    await form.setValue({ s: 0, p: 2, other: 3 });
    expect(read()).toMatchObject({ input: 'with-empty', nullable: 'true', value: '2' });
    expect(form.node('/p')).toBe(node);
  },
);
