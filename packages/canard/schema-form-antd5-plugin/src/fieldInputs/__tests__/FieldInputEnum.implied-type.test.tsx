import { createRef } from 'react';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  type FieldInputDefinition,
  Form,
  type FormHandle,
  type JSONSchema,
} from '@canard/schema-form';

import { FieldInputRadioGroupDefinition } from '../FieldInputRadioGroup';
import { FieldInputStringEnumDefinition } from '../FieldInputStringEnum';
import { FieldInputStringSwitchDefinition } from '../FieldInputStringSwitch';

beforeEach(() =>
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** One field `p` with an `enum` and no type, shown by one input. */
const open = (
  values: readonly unknown[],
  definition: FieldInputDefinition,
  inputType?: string,
) => {
  const ref = createRef<FormHandle<JSONSchema, unknown>>();
  render(
    <Form<JSONSchema, unknown>
      ref={ref}
      jsonSchema={
        {
          type: 'object',
          properties: { p: { enum: values, presentation: { inputType } } },
        } as JSONSchema
      }
      fieldInputDefinitions={[definition]}
    />,
  );
  return ref;
};

it('hands on the number of a radio button, not its text', () => {
  const ref = open([1, 2], FieldInputRadioGroupDefinition, 'radio');
  fireEvent.click(screen.getAllByRole('radio')[1]);
  expect(ref.current?.getValue()).toEqual({ p: 2 });
});

it('hands on the text of a radio button that spells a number', () => {
  const ref = open(['1', '2'], FieldInputRadioGroupDefinition, 'radio');
  fireEvent.click(screen.getAllByRole('radio')[1]);
  expect(ref.current?.getValue()).toEqual({ p: '2' });
});

it('hands on the text of a switch that spells a number', () => {
  const ref = open(['1', '2'], FieldInputStringSwitchDefinition, 'switch');
  fireEvent.click(screen.getByRole('switch'));
  expect(ref.current?.getValue()).toEqual({ p: '1' });
});

it('hands on the text of an option that spells a number', () => {
  const ref = open(['1', '2'], FieldInputStringEnumDefinition);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(document.querySelectorAll('.ant-select-item-option')[1]);
  expect(ref.current?.getValue()).toEqual({ p: '2' });
});
