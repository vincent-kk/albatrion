import type { ReactElement } from 'react';
import { type ChangeEvent, useMemo } from 'react';

import { map } from '@winglet/common-utils/array';
import { isArray } from '@winglet/common-utils/filter';
import { useHandle } from '@winglet/react-utils/hook';

import type { Nullable } from '@aileron/declare';

import type { FieldInputPropsWithSchema } from '@/schema-form/types';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { CheckboxLabelsContext, StringCheckboxJSONSchema } from './type';

/** Render a checkbox per enum choice of a string-array node. */
export const FieldInputStringCheckbox = ({
  labelId,
  getInputId,
  name,
  jsonSchema,
  readOnly,
  disabled,
  defaultValue,
  misfit,
  onChange,
  context,
  alias,
  style,
  className,
}: FieldInputPropsWithSchema<
  Nullable<string>[],
  StringCheckboxJSONSchema,
  CheckboxLabelsContext
>): ReactElement => {
  const checkboxOptions = useMemo(
    () =>
      jsonSchema.items?.enum
        ? map(jsonSchema.items.enum, (rawValue) => {
            const value = EMPTY_STRING + rawValue;
            return {
              value,
              rawValue,
              label: context.checkboxLabels?.[value] || alias?.[value] || value,
            };
          })
        : [],
    [context, jsonSchema, alias],
  );
  const selected = isArray(defaultValue) ? defaultValue : [];

  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = event.target;
    const rawValue = checkboxOptions.find(
      (option) => option.value === value,
    )?.rawValue;
    if (rawValue === undefined) return;

    if (checked) {
      onChange((prev) => [...(isArray(prev) ? prev : []), rawValue]);
    } else {
      onChange((prev) => {
        if (!isArray(prev)) return [];
        const result: Array<(typeof prev)[number]> = [];
        for (let index = 0, count = prev.length; index < count; index++)
          if (index in prev && prev[index] !== rawValue)
            result.push(prev[index]);
        return result;
      });
    }
  });
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-invalid={misfit || undefined}
    >
      {map(
        checkboxOptions,
        ({ value, rawValue, label }, index): ReactElement => {
          const id = getInputId(index);
          return (
            <label key={value} htmlFor={id} style={style} className={className}>
              <input
                type="checkbox"
                id={id}
                name={name}
                readOnly={readOnly}
                disabled={disabled}
                value={value}
                defaultChecked={selected.includes(rawValue)}
                onChange={handleChange}
              />
              {label}
            </label>
          );
        },
      )}
    </div>
  );
};
