import { act, fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  type FieldInputProps,
  FieldNodeEventType,
  FieldNodeState,
  type FieldRendererProps,
  Form,
  isArrayNode,
} from '@/schema-form';

import { renderForm } from '../renderForm';

/** Ordinary controlled consumer; the binding owns finishInput on focus out. */
const Controlled = ({ path, value, onChange }: FieldInputProps) => (
  <input
    id={path}
    value={value ?? ''}
    onChange={(event) => onChange(event.target.value)}
  />
);

/** Render virtual branch children using the component contract, not node internals. */
const Virtual = ({ ChildFields }: FieldInputProps) => (
  <section data-virtual>
    {ChildFields.map((Component) => (
      <Component key={Component.key} />
    ))}
  </section>
);

describe('TEST-020 — finishInput and consumer presentation', () => {
  it('LANDING-145 uncontrolled blur trim refreshes the input while typing preserves spaces', async () => {
    const form = await renderForm({
      type: 'object',
      properties: { text: { type: 'string', options: { trim: true } } },
    });
    try {
      await form.type('/text', '  word  ');
      const before = form.field('/text');
      expect([form.value('/text'), form.node('/text')?.value]).toEqual([
        '  word  ',
        '  word  ',
      ]);
      await form.user.tab();
      expect([form.value('/text'), form.node('/text')?.value]).toEqual([
        'word',
        'word',
      ]);
      expect(form.field('/text')).not.toBe(before);
    } finally {
      form.unmount();
    }
  });

  it('WRITE-083 controlled blur trim replaces source and DOM and preserves edited state', async () => {
    const form = await renderForm({
      type: 'object',
      properties: {
        text: {
          type: 'string',
          options: { trim: true },
          presentation: { FieldInput: Controlled },
        },
      },
    });
    try {
      await form.type('/text', '  word  ');
      const edited = form.node('/text')!.state[FieldNodeState.Edited];
      await form.user.tab();
      expect([form.value('/text'), form.node('/text')?.value]).toEqual([
        'word',
        'word',
      ]);
      expect(edited).toBe(true);
      expect(form.node('/text')!.state[FieldNodeState.Edited]).toBe(edited);
      await act(async () => {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      });
      expect(form.node('/text')!.state[FieldNodeState.Touched]).toBe(true);
    } finally {
      form.unmount();
    }
  });

  it('a blur whose trim refresh remounts the input still sets Touched next frame', async () => {
    const form = await renderForm({
      type: 'object',
      properties: { text: { type: 'string', options: { trim: true } } },
    });
    try {
      await form.type('/text', '  word  ');
      const input = within(form.container).getByRole('textbox');
      act(() => input.blur());
      expect(form.field('/text')).not.toBe(input);
      expect(form.value('/text')).toBe('word');
      expect(form.node('/text')?.state[FieldNodeState.Touched]).not.toBe(true);
      await act(async () => {
        await new Promise(requestAnimationFrame);
      });
      expect(form.node('/text')?.state[FieldNodeState.Touched]).toBe(true);
    } finally {
      form.unmount();
    }
  });

  it('an external write between blur and the next frame preserves deferred Touched', async () => {
    const form = await renderForm({
      type: 'object',
      properties: { text: { type: 'string' } },
    });
    try {
      await form.type('/text', 'draft');
      const input = within(form.container).getByRole('textbox');
      act(() => {
        input.blur();
        form.handle.setValue({ text: 'external' });
      });
      expect(form.field('/text')).not.toBe(input);
      expect(form.value('/text')).toBe('external');
      expect(form.node('/text')?.state[FieldNodeState.Touched]).not.toBe(true);
      await act(async () => {
        await new Promise(requestAnimationFrame);
      });
      expect(form.node('/text')?.state[FieldNodeState.Touched]).toBe(true);
    } finally {
      form.unmount();
    }
  });

  it('sets Touched on both fields after two trim blurs in one frame', async () => {
    const form = await renderForm({
      type: 'object',
      properties: {
        first: { type: 'string', options: { trim: true } },
        second: { type: 'string', options: { trim: true } },
      },
    });
    try {
      const [first, second] = within(form.container).getAllByRole('textbox');
      fireEvent.change(first, { target: { value: '  first  ' } });
      fireEvent.change(second, { target: { value: '  second  ' } });
      act(() => {
        first.focus();
        first.blur();
        second.focus();
        second.blur();
      });
      expect(form.getValue()).toEqual({ first: 'first', second: 'second' });
      expect(form.node('/first')?.state[FieldNodeState.Touched]).not.toBe(true);
      expect(form.node('/second')?.state[FieldNodeState.Touched]).not.toBe(
        true,
      );
      await act(async () => {
        await new Promise(requestAnimationFrame);
      });
      expect(form.node('/first')?.state[FieldNodeState.Touched]).toBe(true);
      expect(form.node('/second')?.state[FieldNodeState.Touched]).toBe(true);
    } finally {
      form.unmount();
    }
  });

  it('sets deferred Touched on the field moved by remove(0) before the frame', async () => {
    const form = await renderForm(
      { type: 'array', items: { type: 'string' } },
      { defaultValue: ['first', 'second'] },
    );
    try {
      const root = form.node('');
      const moved = form.node('/1');
      const input = form.field('/1');
      if (!isArrayNode(root) || !moved || !input)
        throw new Error('Expected two rendered array item fields');
      act(() => {
        input.focus();
        input.blur();
        root.remove(0);
      });
      expect(form.node('/0')).toBe(moved);
      expect(moved.state[FieldNodeState.Touched]).not.toBe(true);
      await act(async () => {
        await new Promise(requestAnimationFrame);
      });
      expect(moved.state[FieldNodeState.Touched]).toBe(true);
    } finally {
      form.unmount();
    }
  });

  it('TEST-020 unchanged trim emits no value delivery and focus select reach the input', async () => {
    const form = await renderForm(
      {
        type: 'object',
        properties: { text: { type: 'string', options: { trim: true } } },
      },
      { defaultValue: { text: 'word' } },
    );
    const valueDelivery = vi.fn();
    const unsubscribe = form.node('/text')!.subscribe((event) => {
      if (event.type & FieldNodeEventType.UpdateValue) valueDelivery();
    });
    try {
      await act(async () => {
        form.handle.focus('/text');
        form.handle.select('/text');
      });
      const field = form.field('/text') as HTMLInputElement;
      expect(document.activeElement).toBe(field);
      expect([field.selectionStart, field.selectionEnd]).toEqual([0, 4]);
      await form.user.tab();
      expect(valueDelivery).not.toHaveBeenCalled();
      expect(form.changeLog()).toEqual([]);
    } finally {
      unsubscribe();
      form.unmount();
    }
  });

  it('LANDING-034 presentation props and custom renderer receive the committed value', async () => {
    const form = await renderForm(
      {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            presentation: {
              FieldInputProps: {
                placeholder: 'Name',
                className: 'custom-name',
              },
            },
          },
        },
      },
      {
        defaultValue: { name: 'loaded' },
        children: (
          <Form.Render path="/name">
            {({ Input, value }: FieldRendererProps) => (
              <section>
                <output>{String(value ?? '')}</output>
                <Input />
              </section>
            )}
          </Form.Render>
        ),
      },
    );
    try {
      expect(form.field('/name')?.getAttribute('placeholder')).toBe('Name');
      expect(form.field('/name')?.classList.contains('custom-name')).toBe(true);
      await form.type('/name', 'edited');
      expect(form.container.querySelector('output')?.textContent).toBe(
        'edited',
      );
      expect(form.getValue()).toEqual({ name: 'edited' });
    } finally {
      form.unmount();
    }
  });

  it('LANDING-167 inline virtual input receives children and resolves the referenced node', async () => {
    const form = await renderForm(
      {
        type: 'object',
        properties: { name: { type: 'string' } },
        options: {
          virtual: {
            group: {
              fields: ['name'],
              presentation: { FieldInput: Virtual },
            },
          },
        },
      },
      { defaultValue: { name: 'loaded' } },
    );
    try {
      expect(form.node('/group/name')).toBe(form.node('/name'));
      expect(
        form.container
          .querySelector('[data-virtual] input')
          ?.closest('[data-path]')
          ?.getAttribute('data-path'),
      ).toBe('/name');
      await act(async () => {
        form.node('/group')!.setValue(['whole']);
      });
      expect(form.getValue()).toEqual({ name: 'whole' });
      expect(form.value('/name')).toBe('whole');
    } finally {
      form.unmount();
    }
  });
});
