import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle, type JSONSchema } from '@canard/schema-form';

import { plugin } from '../index';

// The layout is irrelevant to these values.
class TestResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = TestResizeObserver;
afterEach(cleanup);

/** A place of the tuple without a schema has no row, so the order of the rows is not the position in the array. */
it('removes the row beside the button and counts the positions of a tuple that leaves one out', () => {
  const ref = createRef<FormHandle>();
  const jsonSchema = {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [undefined, { type: 'string' }],
        items: { type: 'number' },
        maxItems: 3,
      },
    },
  } as unknown as JSONSchema;
  const view = render(
    <Form
      ref={ref}
      jsonSchema={jsonSchema}
      defaultValue={{ rows: ['x', 'y', 3] }}
      fieldInputDefinitions={plugin.fieldInputDefinitions}
    />,
  );
  const list = (label: string) =>
    [...view.container.querySelectorAll('button')].filter(
      ({ textContent }) => textContent === label,
    );
  expect([list('-').length, list('+').length]).toEqual([2, 0]);
  act(() => void fireEvent.click(list('-')[0]));
  expect(ref.current!.findNode('/rows')!.value).toEqual(['x', '3']);
  expect(list('+').length).toBe(1);
});
