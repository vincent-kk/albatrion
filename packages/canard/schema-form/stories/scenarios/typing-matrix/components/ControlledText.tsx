import type { FieldInputProps } from '../../../../src';

/**
 * Bind a native text input directly to the reading delivered by the Form.
 * @param props - The binding supplies the reading and its input callback.
 * @returns A text input for either a string or the observed controlled number case.
 */
export function ControlledText({
  inputId,
  value,
  onChange,
  readOnly,
  disabled,
}: FieldInputProps) {
  return (
    <input
      id={inputId}
      value={String(value ?? '')}
      readOnly={readOnly}
      disabled={disabled}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}
