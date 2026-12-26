import { createRef } from 'react';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@canard/schema-form';

import { plugin } from '../index';

beforeEach(() =>
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each([
  ['preserves an off-list string until removal', 'legacy', 'legacy', false],
  ['preserves the string "null" until removal', 'null', 'null', false],
  ['preserves the empty item until removal', null, undefined, false],
  [
    'shows a null tag for a rejected object and emits the empty item',
    { legacy: 'data' },
    undefined,
    true,
  ],
  [
    'shows a null tag for a rejected array and emits the empty item',
    ['legacy'],
    undefined,
    true,
  ],
] as const)('multi select %s', (_title, source, item, isMisfit) => {
  const ref = createRef<FormHandle>();
  const onChange = vi.fn();
  const { container } = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: { type: 'string', enum: ['news', 'sports'] },
      }}
      defaultValue={[source, 'sports']}
      fieldInputDefinitions={plugin.fieldInputDefinitions}
      onChange={onChange}
    />,
  );
  expect(ref.current!.getValue()).toEqual([item, 'sports']);
  if (isMisfit) {
    const node = ref.current!.findNode('/0')!;
    expect([node.source, node.value, node.isMisfit]).toEqual([
      source,
      undefined,
      true,
    ]);
    expect(ref.current!.node!.isMisfit).toBe(false);
    expect(screen.getByText('null', { exact: true })).toBeTruthy();
    expect(screen.getByText('sports', { exact: true })).toBeTruthy();
  }
  fireEvent.mouseDown(screen.getByRole('combobox'));
  act(() => fireEvent.click(screen.getByTitle('news')));
  expect(ref.current!.getValue()).toEqual([item, 'sports', 'news']);
  expect(onChange.mock.lastCall?.[0]).toEqual([item, 'sports', 'news']);
  if (isMisfit) {
    const node = ref.current!.findNode('/0')!;
    expect([node.source, node.value, node.isMisfit]).toEqual([
      null,
      undefined,
      false,
    ]);
  }
  act(() =>
    fireEvent.click(
      document.querySelector('.ant-select-item-option[title="sports"]')!,
    ),
  );
  expect(ref.current!.getValue()).toEqual([item, 'news']);
  const removes = container.querySelectorAll(
    '.ant-select-selection-item-remove',
  );
  expect(removes).toHaveLength(2);
  act(() => fireEvent.click(removes[0]));
  expect(ref.current!.getValue()).toEqual(['news']);
  act(() =>
    fireEvent.click(
      container.querySelector('.ant-select-selection-item-remove')!,
    ),
  );
  expect(ref.current!.getValue()).toEqual([]);
});
