import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { FieldInputArrayDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputArray';
import { FieldInputBooleanDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputBoolean';
import { FieldInputDateFormatDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputDateFormat';
import { FieldInputNumberDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputNumber';
import { FieldInputObjectDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputObject';
import { FieldInputStringDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputString';
import { FieldInputStringCheckboxDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputStringCheckbox';
import { FieldInputStringEnumDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputStringEnum';
import { FieldInputStringRadioDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputStringRadio';
import { FieldInputUnionDefinition } from '../../fieldInputs/fieldInputDefinitions/FieldInputUnion';
import {
  type FieldInputDefinition,
  type FieldInputProps,
  Form,
  type FormHandle,
  type JSONSchema,
} from '../../index';

afterEach(cleanup);

/** Source rejected by numeric, boolean and structured fields. */
const unreadText = 'unread text';
/** Source rejected by string fields without a scalar conversion. */
const unreadObject = { unread: true };

/** Shipped controls exercised against the field kind that normally selects them. */
const cases: readonly (readonly [
  string,
  FieldInputDefinition,
  JSONSchema,
  unknown,
])[] = [
  ['number', FieldInputNumberDefinition, { type: 'number' }, unreadText],
  ['boolean', FieldInputBooleanDefinition, { type: 'boolean' }, unreadText],
  [
    'array',
    FieldInputArrayDefinition,
    { type: 'array', items: { type: 'string' } },
    unreadText,
  ],
  ['text', FieldInputStringDefinition, { type: 'string' }, unreadObject],
  [
    'checkbox group',
    FieldInputStringCheckboxDefinition,
    {
      type: 'array',
      items: { type: 'string', enum: ['a', 'b'] },
      presentation: { inputType: 'checkbox' },
    },
    unreadText,
  ],
  [
    'select',
    FieldInputStringEnumDefinition,
    { type: 'string', enum: ['a', 'b'] },
    unreadObject,
  ],
  [
    'radio group',
    FieldInputStringRadioDefinition,
    { type: 'string', enum: ['a', 'b'], presentation: { inputType: 'radio' } },
    unreadObject,
  ],
  [
    'object',
    FieldInputObjectDefinition,
    { type: 'object', properties: { child: { type: 'number' } } },
    unreadText,
  ],
  [
    'union',
    FieldInputUnionDefinition,
    { type: ['number', 'boolean'] },
    unreadText,
  ],
  [
    'date',
    FieldInputDateFormatDefinition,
    { type: 'string', format: 'date' },
    unreadObject,
  ],
  [
    'month',
    FieldInputDateFormatDefinition,
    { type: 'string', format: 'month' },
    unreadObject,
  ],
  [
    'time',
    FieldInputDateFormatDefinition,
    { type: 'string', format: 'time' },
    unreadObject,
  ],
  [
    'week',
    FieldInputDateFormatDefinition,
    { type: 'string', format: 'week' },
    unreadObject,
  ],
  [
    'datetime-local',
    FieldInputDateFormatDefinition,
    { type: 'string', format: 'datetime-local' },
    unreadObject,
  ],
];

it.each(cases)(
  'keeps unread data while mounting, focusing and blurring the %s input',
  async (_label, definition, schema, source) => {
    const ref = createRef<FormHandle>();
    const Component = definition.Component;
    const shown = vi.fn();
    const emitted = vi.fn();
    const errors = vi.fn();
    const { container } = render(
      <Form
        ref={ref}
        jsonSchema={{ type: 'object', properties: { p: schema } }}
        defaultValue={{ p: source }}
        onError={errors}
        fieldInputDefinitions={[
          {
            ...definition,
            Component: (props: FieldInputProps) => {
              if (props.path !== '/p') return <Component {...props} />;
              shown(props.misfit);
              return (
                <Component
                  {...props}
                  onChange={(
                    ...args: Parameters<FieldInputProps['onChange']>
                  ) => {
                    emitted(...args);
                    props.onChange(...args);
                  }}
                />
              );
            },
          },
        ]}
      />,
    );
    const node = ref.current!.findNode('/p')!;
    expect(shown).toHaveBeenCalledWith(true);
    expect(node.source, 'mount').toStrictEqual(source);
    const field = container.querySelector('[data-path="/p"]')!;
    const controls = [
      ...field.querySelectorAll<HTMLElement>(
        'input, textarea, button, select, [tabindex]',
      ),
    ].filter(
      (control) => control.tabIndex >= 0 && !control.hasAttribute('disabled'),
    );
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      await act(async () => control.focus());
      expect(node.source, 'focus').toStrictEqual(source);
      await act(async () => control.blur());
      expect(node.source, 'blur').toStrictEqual(source);
    }
    expect(node.isMisfit).toBe(true);
    expect(emitted).not.toHaveBeenCalled();
    expect(errors.mock.calls.map(([record]) => record.level)).not.toContain(
      'error',
    );
  },
);
