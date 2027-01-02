import { createRef, useEffect } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, ValidationMode } from '@/schema-form';
import type { FieldInputProps, FieldNode, FormHandle } from '@/schema-form';
import { FormErrorCode } from '@/schema-form/errors';

import {
  diagnosticRecordSchema,
  diagnosticRecordValue,
} from '../fixtures/diagnosticRecordForm';

afterEach(cleanup);

it('keeps the mounted input when the write that would hide it is discarded', () => {
  const ref = createRef<FormHandle>();
  const unmount = vi.fn();
  let inputNode: FieldNode | undefined;
  const Input = ({ node, value }: FieldInputProps) => {
    inputNode = node;
    useEffect(() => unmount, []);
    return <input aria-label="manual" value={String(value)} readOnly />;
  };
  const view = render(
    <Form
      ref={ref}
      jsonSchema={diagnosticRecordSchema}
      defaultValue={diagnosticRecordValue}
      fieldInputMap={{ '/manual': Input }}
      validationMode={ValidationMode.None}
      onError={vi.fn()}
    />,
  );
  const handle = ref.current!;
  const held = handle.findNode('/manual')!;
  const input = view.getByLabelText('manual');
  expect(input).toHaveProperty('value', '10');
  expect(inputNode === held).toBe(true);

  act(() => {
    expect(() => handle.findNode('/go')!.setValue(true)).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
  });
  expect(view.getByLabelText('manual')).toBe(input);
  expect(input).toHaveProperty('value', '10');
  expect(handle.findNode('/manual') === held).toBe(true);

  act(() => handle.findNode('/go')!.setValue(false));
  expect(view.getByLabelText('manual')).toBe(input);
  expect(input).toHaveProperty('value', '10');
  expect(unmount).not.toHaveBeenCalled();
  expect(handle.findNode('/manual') === held).toBe(true);
  expect(inputNode === held).toBe(true);
});
