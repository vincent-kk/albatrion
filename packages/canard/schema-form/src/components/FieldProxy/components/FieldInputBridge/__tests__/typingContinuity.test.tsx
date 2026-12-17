import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { FieldNodeEventType, ValidationMode } from '@/schema-form/core';

afterEach(cleanup);

/**
 * Mount an uncontrolled text input that rewrites its own accepted value.
 * @returns The live input, node, and current rendered textbox.
 */
function mount() {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'string',
        controls: {
          injectTo: (value) => ({ '.': String(value).toUpperCase() }),
        },
      }}
      defaultValue="AB"
      validationMode={ValidationMode.None}
    />,
  );
  const node = ref.current?.node;
  if (!node) throw new Error('Expected a mounted string node');
  const textbox = () => view.getByRole('textbox');
  return { node, textbox, input: textbox() };
}

it.each([false, true])(
  'admits later preedits after an own refresh in a batch=%s',
  (batch) => {
    const { input, node, textbox } = mount();
    const revision = node.revision(FieldNodeEventType.RequestRefresh);
    fireEvent.compositionStart(input);
    const preedit = () => fireEvent.input(input, { target: { value: 'abㅎ' } });
    if (batch) act(() => node.batch(preedit));
    else preedit();
    expect(node.value).toBe('ABㅎ');
    expect(node.revision(FieldNodeEventType.RequestRefresh)).toBe(revision + 1);
    expect(textbox()).toBe(input);
    for (const value of ['ab하', 'ab한', 'ab한ㄱ', 'ab한그', 'ab한글'])
      fireEvent.input(input, { target: { value } });
    fireEvent.compositionEnd(input, { data: '한글' });
    expect(node.value).toBe('AB한글');
    expect(node.outputValue).toBe('AB한글');
  },
);

it('rejects a later preedit when a caller writes during an own composition', () => {
  const { input, node, textbox } = mount();
  fireEvent.compositionStart(input);
  fireEvent.input(input, { target: { value: 'abㅎ' } });
  act(() => node.setValue('server'));
  expect(textbox()).toBe(input);
  fireEvent.input(input, { target: { value: 'ab한글' } });
  fireEvent.compositionEnd(input, { data: '한글' });
  expect(node.value).toBe('SERVER');
  expect(textbox()).toHaveProperty('value', 'SERVER');
});

it.each([false, true])(
  'treats an own preedit and a caller write as foreign in either batch order=%s',
  (callerFirst) => {
    const { input, node, textbox } = mount();
    const revision = node.revision(FieldNodeEventType.RequestRefresh);
    fireEvent.compositionStart(input);
    act(() =>
      node.batch(() => {
        if (callerFirst) node.setValue('server');
        fireEvent.input(input, { target: { value: 'abㅎ' } });
        if (!callerFirst) node.setValue('server');
      }),
    );
    const published = callerFirst ? 'ABㅎ' : 'SERVER';
    expect(node.value).toBe(published);
    expect(node.revision(FieldNodeEventType.RequestRefresh)).toBe(revision + 1);
    expect(textbox()).toBe(input);
    fireEvent.input(input, { target: { value: 'ab한글' } });
    fireEvent.compositionEnd(input, { data: '한글' });
    expect(node.value).toBe(published);
    expect(textbox()).toHaveProperty('value', published);
  },
);
