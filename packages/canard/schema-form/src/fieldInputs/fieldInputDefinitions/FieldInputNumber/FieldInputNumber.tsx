import type { ReactElement } from 'react';
import { type ChangeEvent } from 'react';

import { useHandle } from '@winglet/react-utils/hook';

import type { Nullable } from '@aileron/declare';

import type { FieldInputProps } from '@/schema-form/types';

import { readArrayItemTitleId } from '../../utils/readArrayItemTitleId';
import { useControlledNativeDraft } from '../../utils/useControlledNativeDraft';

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
  const draft = useControlledNativeDraft(
    isControlled
      ? typeof value === 'number' && Number.isFinite(value)
        ? String(value)
        : ''
      : undefined,
  );
  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.validity.badInput) return;
    onChange(
      event.target.value === '' ? undefined : event.target.valueAsNumber,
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
      defaultValue={
        defaultValue == null ||
        (typeof defaultValue === 'number' && !Number.isFinite(defaultValue))
          ? undefined
          : defaultValue
      }
      onChange={handleChange}
      onBlur={(event) => {
        if (
          event.target.validity.badInput &&
          (!isControlled || !draft.isComposing.current)
        )
          event.target.value =
            value == null ||
            (typeof value === 'number' && !Number.isFinite(value))
              ? ''
              : '' + value;
      }}
      style={style}
      className={className}
      {...draft.inputProps}
    />
  );
};
