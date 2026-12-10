import type { ReactNode } from 'react';
import { type CompositeCase, pluginFormPlan } from '@aileron/schema-form-scenarios';
import { ErrorVisibility, type FieldInputProps, ValidationMode, VirtualizationBackfill } from '@/schema-form';

/**
 * Input that throws while rendering on the CX-06 trigger value.
 * @param props - FieldInput props.
 * @returns The text input; throws on pluginFormPlan.trigger.
 */
export const ThrowOnTrigger = ({
  path,
  value,
  onChange,
}: FieldInputProps<string>): ReactNode => {
  if (value === pluginFormPlan.trigger)
    throw new Error(`input at ${path} threw`);
  return (
    <input
      id={path}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
};

/**
 * Map a case's plain props to Form props; the errors prop belongs to the consumer tail and is not mounted here.
 * @param props - Plain props from the case data.
 * @returns Form props for renderForm.
 */
export const toFormProps = (props: CompositeCase['props']) => ({
  ...(props?.context && { context: props.context }),
  ...(props?.validationMode && {
    validationMode: ValidationMode[props.validationMode],
  }),
  ...(typeof props?.errorVisibility === 'boolean' && {
    errorVisibility: props.errorVisibility,
  }),
  ...(typeof props?.errorVisibility === 'string' && {
    errorVisibility: ErrorVisibility[props.errorVisibility],
  }),
  ...(props?.virtualization && {
    virtualization: {
      ...props.virtualization,
      backfill:
        props.virtualization.backfill === 'idle'
          ? VirtualizationBackfill.Idle
          : VirtualizationBackfill.None,
    },
  }),
});
