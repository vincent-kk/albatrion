import { createRef, useLayoutEffect } from 'react';

import { act, fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { type FieldNode, ValidationMode } from '@/schema-form/core';
import type { FieldInputProps } from '@/schema-form/types';

import { FieldInputUnion } from '../../FieldInputUnion';

/** Kinds used in the selected lists of the union text draft. */
type DraftKind = 'string' | 'number' | 'boolean' | 'null';

/**
 * Mount the shipped union input through a Form binding with observable emissions.
 * @param wideKinds - Authored union kinds before selection.
 * @param narrowKinds - Kinds selected by the sibling flag.
 * @param narrow - Whether to start with the sibling flag enabled.
 * @param source - Starting source, chosen to differ from the draft under test.
 * @returns The input, public node readers, and calls at both write boundaries.
 */
export function renderUnionDraft(
  wideKinds: readonly DraftKind[],
  narrowKinds: readonly DraftKind[],
  narrow: boolean,
  source: string | number | boolean,
) {
  const handle = createRef<FormHandle>();
  const emissions = vi.fn<(value: unknown) => void>();
  const formChanges = vi.fn();
  const mounts = vi.fn();

  /** Observe the actual input's lifetime and writes independently of Form outputs. */
  function ObservedUnion(props: FieldInputProps) {
    useLayoutEffect(() => {
      mounts();
    }, []);
    return (
      <FieldInputUnion
        {...props}
        onChange={(value) => {
          emissions(value);
          props.onChange(value);
        }}
      />
    );
  }

  const view = render(
    <Form
      ref={handle}
      jsonSchema={{
        type: 'object',
        properties: {
          narrow: { type: 'boolean' },
          v: {
            type: [...wideKinds],
            presentation: { FieldInput: ObservedUnion },
          },
        },
        allOf: [
          {
            controls: { active: './narrow' },
            properties: { v: { type: [...narrowKinds] } },
          },
        ],
      }}
      defaultValue={{ narrow, v: source }}
      validationMode={ValidationMode.None}
      onChange={formChanges}
      onError={() => {}}
    />,
  );

  return {
    emissions,
    formChanges,
    mounts,
    /** Read the current native input, including after a refresh. */
    input() {
      const input = view.getByRole('textbox');
      if (!(input instanceof HTMLInputElement))
        throw Error('Expected a textbox');
      return input;
    },
    /** Read the bound field after React has delivered the operation. */
    field(): FieldNode {
      const field = handle.current?.findNode('/v');
      if (!field) throw Error('Expected the union field');
      return field;
    },
    /** Write the sibling gate through its normal public node. */
    setNarrow(next: boolean) {
      const gate = handle.current?.findNode('/narrow');
      if (!gate) throw Error('Expected the selection flag');
      act(() => gate.setValue(next));
    },
    /** Select the narrower kinds and then restore the outer endpoint in one batch. */
    roundTrip() {
      const gate = handle.current?.findNode('/narrow');
      if (!gate) throw Error('Expected the selection flag');
      act(() =>
        gate.batch(() => {
          gate.setValue(true);
          gate.setValue(false);
        }),
      );
    },
    /** Make a text edit with an explicit native caret. */
    edit(input: HTMLInputElement, text: string) {
      const caret = Math.min(1, text.length);
      fireEvent.change(input, {
        target: { value: text, selectionStart: caret, selectionEnd: caret },
      });
    },
    unmount: view.unmount,
  };
}
