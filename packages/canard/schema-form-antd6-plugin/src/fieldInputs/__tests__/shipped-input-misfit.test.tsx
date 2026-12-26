import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputDefinition,
  type FieldInputProps,
  Form,
  type FormHandle,
  type JSONSchema,
} from '@canard/schema-form';

import { FieldInputArrayDefinition } from '../FieldInputArray';
import { FieldInputBooleanDefinition } from '../FieldInputBoolean';
import { FieldInputBooleanSwitchDefinition } from '../FieldInputBooleanSwitch';
import { FieldInputDateDefinition } from '../FieldInputDate';
import { FieldInputDateRangeDefinition } from '../FieldInputDateRange';
import { FieldInputMonthDefinition } from '../FieldInputMonth';
import { FieldInputMonthRangeDefinition } from '../FieldInputMonthRange';
import { FieldInputNumberDefinition } from '../FieldInputNumber';
import { FieldInputRadioGroupDefinition } from '../FieldInputRadioGroup';
import { FieldInputSliderDefinition } from '../FieldInputSlider';
import { FieldInputStringDefinition } from '../FieldInputString';
import { FieldInputStringCheckboxDefinition } from '../FieldInputStringCheckbox';
import { FieldInputStringEnumDefinition } from '../FieldInputStringEnum';
import { FieldInputStringSwitchDefinition } from '../FieldInputStringSwitch';
import { FieldInputTextareaDefinition } from '../FieldInputTextarea';
import { FieldInputTimeDefinition } from '../FieldInputTime';
import { FieldInputTimeRangeDefinition } from '../FieldInputTimeRange';
import { FieldInputUriDefinition } from '../FieldInputUri';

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
    'boolean switch',
    FieldInputBooleanSwitchDefinition,
    { type: 'boolean', presentation: { inputType: 'switch' } },
    unreadText,
  ],
  [
    'string switch',
    FieldInputStringSwitchDefinition,
    { type: 'string', enum: ['a', 'b'], presentation: { inputType: 'switch' } },
    unreadObject,
  ],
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
    'radio group',
    FieldInputRadioGroupDefinition,
    { type: 'string', enum: ['a', 'b'], presentation: { inputType: 'radio' } },
    unreadObject,
  ],
  [
    'textarea',
    FieldInputTextareaDefinition,
    { type: 'string', format: 'textarea' },
    unreadObject,
  ],
  [
    'select',
    FieldInputStringEnumDefinition,
    { type: 'string', enum: ['a', 'b'] },
    unreadObject,
  ],
  [
    'multi-select',
    FieldInputStringEnumDefinition,
    { type: 'array', items: { type: 'string', enum: ['a', 'b'] } },
    unreadText,
  ],
  [
    'URI',
    FieldInputUriDefinition,
    { type: 'string', format: 'uri' },
    unreadObject,
  ],
  [
    'slider',
    FieldInputSliderDefinition,
    { type: 'number', presentation: { inputType: 'slider' } },
    unreadText,
  ],
  [
    'date',
    FieldInputDateDefinition,
    { type: 'string', format: 'date' },
    unreadObject,
  ],
  [
    'month',
    FieldInputMonthDefinition,
    { type: 'string', format: 'month' },
    unreadObject,
  ],
  [
    'time',
    FieldInputTimeDefinition,
    { type: 'string', format: 'time' },
    unreadObject,
  ],
  [
    'date range',
    FieldInputDateRangeDefinition,
    { type: 'array', items: { type: 'string' }, format: 'date-range' },
    unreadText,
  ],
  [
    'month range',
    FieldInputMonthRangeDefinition,
    { type: 'array', items: { type: 'string' }, format: 'month-range' },
    unreadText,
  ],
  [
    'time range',
    FieldInputTimeRangeDefinition,
    { type: 'array', items: { type: 'string' }, format: 'time-range' },
    unreadText,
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
