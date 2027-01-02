import type { ReactElement } from 'react';
import { type ChangeEvent } from 'react';

import { useHandle } from '@winglet/react-utils/hook';

import type { Nullable } from '@aileron/declare';

import type { FieldInputProps } from '@/schema-form/types';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { readArrayItemTitleId } from '../../utils/readArrayItemTitleId';
import { useBadInputHold } from './hooks/useBadInputHold';

/** Render a number input whose empty field writes undefined and whose bad input stays a draft. */
export const FieldInputNumber = ({
  inputId: fieldId,
  labelId,
  node,
  name,
  jsonSchema,
  readOnly,
  disabled,
  defaultValue,
  value,
  misfit,
  onChange,
  placeholder,
  style,
  className,
}: FieldInputProps<Nullable<number>>): ReactElement => {
  const isControlled = jsonSchema.presentation?.controlled === true;
  const [isBadInputHeld, holdBadInput, releaseBadInput] = useBadInputHold(
    value,
    isControlled,
  );
  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.validity.badInput) {
      holdBadInput();
      return;
    }
    releaseBadInput();
    onChange(
      event.target.value === EMPTY_STRING ? undefined : event.target.valueAsNumber,
    );
  });
  return (
    <input
      type="number"
      id={fieldId}
      name={name}
      step={jsonSchema.multipleOf}
      readOnly={readOnly}
      disabled={disabled}
      placeholder={placeholder}
      aria-labelledby={readArrayItemTitleId(node, labelId)}
      aria-invalid={misfit || undefined}
      value={
        isControlled
          ? !isBadInputHeld &&
            typeof value === 'number' &&
            Number.isFinite(value)
            ? value
            : EMPTY_STRING
          : undefined
      }
      defaultValue={
        isControlled ||
        defaultValue == null ||
        (typeof defaultValue === 'number' && !Number.isFinite(defaultValue))
          ? undefined
          : defaultValue
      }
      onChange={handleChange}
      onBlur={(event) => {
        if (isControlled) releaseBadInput();
        if (event.target.validity.badInput)
          event.target.value =
            value == null ||
            (typeof value === 'number' && !Number.isFinite(value))
              ? EMPTY_STRING
              : EMPTY_STRING + value;
      }}
      style={style}
      className={className}
    />
  );
};
