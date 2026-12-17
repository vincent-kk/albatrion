import type { ReactElement } from 'react';
import { type ChangeEvent, useMemo } from 'react';

import { map } from '@winglet/common-utils/array';
import { useHandle } from '@winglet/react-utils/hook';

import type { Optional } from '@aileron/declare';
import type { Nullable } from '@aileron/declare';

import type {
  FieldInputPropsWithSchema,
  StringSchema,
} from '@/schema-form/types';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { readArrayItemTitleId } from '../../utils/readArrayItemTitleId';
import { readEnumOptionValue } from '../../utils/readEnumOptionValue';
import type { EnumLabelsContext } from './type';

/** Render a select for a string enum node. */
export const FieldInputStringEnum = ({
  inputId: fieldId,
  labelId,
  node,
  name,
  jsonSchema,
  defaultValue,
  onChange,
  readOnly,
  disabled,
  misfit,
  context,
  alias,
  style,
  className,
}: FieldInputPropsWithSchema<
  Nullable<string>,
  StringSchema,
  EnumLabelsContext
>): ReactElement => {
  const enumOptions = useMemo(
    () =>
      jsonSchema.enum
        ? map(jsonSchema.enum, (rawValue) => {
            const value = EMPTY_STRING + rawValue;
            return {
              value,
              rawValue,
              label: context.enumLabels?.[value] || alias?.[value] || value,
            };
          })
        : [],
    [context, jsonSchema, alias],
  );
  const initialValue = useMemo(() => {
    if (defaultValue === undefined) return EMPTY_STRING;
    if (defaultValue === null) return EMPTY_STRING + null;
    return defaultValue;
  }, [defaultValue]);
  let outOfDomainValue: Optional<string>;
  if (defaultValue === undefined) {
    outOfDomainValue = EMPTY_STRING;
  } else {
    let matches = defaultValue !== null;
    if (matches) {
      let hasMatchingOption = false;
      for (let index = 0, count = enumOptions.length; index < count; index++) {
        const option = enumOptions[index];

        if (option.value === EMPTY_STRING + defaultValue) {
          hasMatchingOption = true;
          break;
        }
      }
      matches = !hasMatchingOption;
    }
    outOfDomainValue = matches ? EMPTY_STRING + defaultValue : undefined;
  }

  const handleChange = useHandle((event: ChangeEvent<HTMLSelectElement>) => {
    const rawValue = readEnumOptionValue(enumOptions, event.target.value);
    if (rawValue === undefined) return;
    onChange(rawValue);
  });
  return (
    <select
      id={fieldId}
      name={name}
      disabled={disabled || readOnly}
      defaultValue={initialValue}
      onChange={handleChange}
      style={style}
      className={className}
      aria-labelledby={readArrayItemTitleId(node, labelId)}
      aria-invalid={misfit || undefined}
    >
      {outOfDomainValue !== undefined && (
        <option disabled value={outOfDomainValue}>
          {outOfDomainValue}
        </option>
      )}
      {map(
        enumOptions,
        ({ value, label }): ReactElement => (
          <option key={value} value={value}>
            {label}
          </option>
        ),
      )}
    </select>
  );
};
