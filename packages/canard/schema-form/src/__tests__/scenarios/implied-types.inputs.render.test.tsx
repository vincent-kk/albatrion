import { describe, expect, it } from 'vitest';

import type { JSONSchema } from '@/schema-form';

import { renderForm } from '../renderForm';

/** One field `p` with literals and no type. */
const open = (literals: object, inputType: string | undefined, p?: unknown) =>
  renderForm(
    {
      type: 'object',
      properties: { p: { ...literals, presentation: { inputType } } },
    } as JSONSchema,
    { defaultValue: p === undefined ? undefined : ({ p } as never) },
  );

describe('the input of a field whose literals imply its kind', () => {
  it.each([undefined, 'radio'])(
    'hands on a number for numbers (input type %s)',
    async (inputType) => {
      const form = await open({ enum: [1, 2] }, inputType);
      await form.type('/p', '2');
      expect(form.handle.getValue()).toEqual({ p: 2 });
      form.unmount();
    },
  );

  it('hands on a text for texts that spell numbers', async () => {
    const form = await open({ enum: ['1', '2'] }, undefined);
    await form.selectOption('/p', '2');
    expect(form.handle.getValue()).toEqual({ p: '2' });
    form.unmount();
  });

  it('hands on a text from a radio group of texts that spell numbers', async () => {
    const form = await open({ enum: ['1', '2'] }, 'radio');
    const radio = form.container.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]',
    )[1];
    await form.user.click(radio);
    expect(form.handle.getValue()).toEqual({ p: '2' });
    form.unmount();
  });

  it('hands on a boolean for booleans', async () => {
    const form = await open({ enum: [true, false] }, undefined);
    await form.toggle('/p');
    expect(form.handle.getValue()).toEqual({ p: true });
    form.unmount();
  });

  it('does not show a number as the choice of a text that spells it', async () => {
    const form = await open({ enum: ['1', '2'] }, undefined, 1);
    const select = form.field('/p') as HTMLSelectElement;
    expect(form.handle.getValue()).toEqual({ p: 1 });
    expect(select.selectedOptions[0].disabled).toBe(true);
    await form.user.selectOptions(select, select.options[1]);
    expect(form.handle.getValue()).toEqual({ p: '1' });
    form.unmount();
  });
});
