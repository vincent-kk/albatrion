import type { ReactElement } from 'react';
import { type ChangeEvent, type ComponentPropsWithRef, useMemo } from 'react';

import { useHandle } from '@winglet/react-utils/hook';

import type { FieldInputProps } from '@/schema-form/types';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { readArrayItemTitleId } from '../../utils/readArrayItemTitleId';
import { readNativeTextValue } from '../../utils/readNativeTextValue';

/** Render the common string input; binding wrappers may supply native draft handlers. */
export const FieldInputString = ({
  inputId: fieldId,
  labelId,
  node,
  name,
  readOnly,
  disabled,
  misfit,
  jsonSchema,
  defaultValue,
  value,
  onChange,
  placeholder,
  style,
  className,
  inputProps,
}: FieldInputProps & {
  inputProps?: ComponentPropsWithRef<'input'>;
}): ReactElement => {
  const isControlled = jsonSchema.presentation?.controlled === true;
  const type = useMemo(() => {
    if (jsonSchema?.format === 'password') return 'password';
    else if (jsonSchema?.format === 'email') return 'email';
    else return 'text';
  }, [jsonSchema?.format]);
  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) => {
    onChange(readNativeTextValue(event.target.value));
  });
  return (
    <input
      type={type}
      id={fieldId}
      name={name}
      readOnly={readOnly}
      disabled={disabled}
      placeholder={placeholder}
      value={isControlled ? (value ?? EMPTY_STRING) : undefined}
      defaultValue={isControlled ? undefined : (defaultValue ?? undefined)}
      onChange={handleChange}
      style={style}
      className={className}
      aria-labelledby={readArrayItemTitleId(node, labelId)}
      aria-invalid={misfit || undefined}
      {...inputProps}
    />
  );
};
