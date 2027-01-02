import { afterEach, expect, it } from 'vitest';

import { type FormHarness, renderForm } from '../renderForm';

let form: FormHarness;
afterEach(() => form?.unmount());

/** The options and the required mark the field shows. */
const shown = (path: string) => {
  const field = form.wrapper(path);
  return {
    options: [...(field?.querySelectorAll('option') ?? [])].map(
      ({ value }) => value,
    ),
    isMarked: field?.textContent?.includes('*') ?? false,
  };
};

it('shows the present options and required mark of a field that left and returned in one input', async () => {
  const flag = { type: 'boolean' } as const;
  form = await renderForm(
    {
      type: 'object',
      properties: {
        on: flag,
        mode: { ...flag, controls: { derived: '../on' } },
        v: {
          type: 'string',
          enum: ['x', 'y', 'z'],
          controls: { active: '/on === /mode' },
        },
      },
      allOf: [
        {
          controls: { active: '/on === true' },
          properties: { v: { enum: ['x', 'y'] } },
          required: ['v'],
        },
      ],
    },
    { defaultValue: { on: false, mode: false, v: 'x' } },
  );
  expect(shown('/v')).toEqual({ options: ['x', 'y', 'z'], isMarked: false });
  await form.toggle('/on');
  expect(shown('/v')).toEqual({ options: ['x', 'y'], isMarked: true });
  expect(form.getValue()).toEqual({ on: true, mode: true, v: 'x' });
});
