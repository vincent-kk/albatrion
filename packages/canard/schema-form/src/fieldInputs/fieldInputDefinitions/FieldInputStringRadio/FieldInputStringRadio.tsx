import type { ReactElement } from 'react';
import { type ChangeEvent, useLayoutEffect, useMemo, useRef } from 'react';

import { map } from '@winglet/common-utils/array';
import { useHandle } from '@winglet/react-utils/hook';

import type { Nullable } from '@aileron/declare';

import type {
  FieldInputPropsWithSchema,
  StringSchema,
} from '@/schema-form/types';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { RadioLabelsContext } from './type';
import { readEnumOptionValue } from '../../utils/readEnumOptionValue';

/** Render a radio group for a string enum node. */
export const FieldInputStringRadio = ({
  inputId: fieldId,
  labelId,
  getInputId,
  jsonSchema,
  readOnly,
  disabled,
  misfit,
  defaultValue,
  value: committedValue,
  onChange,
  context,
  alias,
  style,
  className,
}: FieldInputPropsWithSchema<
  Nullable<string>,
  StringSchema,
  RadioLabelsContext
>): ReactElement => {
  const radioOptions = useMemo(
    () =>
      jsonSchema.enum
        ? map(jsonSchema.enum, (rawValue: Nullable<string>) => {
            const value = EMPTY_STRING + rawValue;
            return {
              value,
              rawValue,
              label: context.radioLabels?.[value] || alias?.[value] || value,
            };
          })
        : [],
    [context, jsonSchema, alias],
  );
  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) => {
    const rawValue = readEnumOptionValue(radioOptions, event.target.value);
    if (rawValue === undefined) return;
    onChange(rawValue);
  });
  const group = useRef<HTMLSpanElement>(null);
  const restoreSelection = useHandle(() => {
    const inputs = group.current?.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]',
    );
    inputs?.forEach((input, index) => {
      input.checked = radioOptions[index].rawValue === committedValue;
    });
  });
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (mounted.current) restoreSelection();
    else mounted.current = true;
  }, [fieldId, restoreSelection]);
  return (
    <span
      ref={group}
      role="group"
      aria-labelledby={labelId}
      aria-invalid={misfit || undefined}
    >
      {map(radioOptions, ({ value, rawValue, label }, index): ReactElement => {
        const id = getInputId(index);
        return (
          <label key={value} htmlFor={id} style={style} className={className}>
            <input
              type="radio"
              id={id}
              name={fieldId}
              readOnly={readOnly}
              disabled={disabled}
              value={value}
              defaultChecked={rawValue === defaultValue}
              onChange={handleChange}
            />
            {label}
          </label>
        );
      })}
    </span>
  );
};
