/* eslint-disable no-sparse-arrays -- a place of a tuple without a schema is what these tests are about */
import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import type { JSONSchema } from '@/schema-form/types';

afterEach(cleanup);

const STRING = { type: 'string' };
const NUMBER = { type: 'number' };

/** Draw a form that is one list with the default inputs. */
const renderList = (list: object, rows: readonly unknown[]) => {
  const ref = createRef<FormHandle>();
  const jsonSchema = {
    type: 'object',
    properties: { rows: { type: 'array', ...list } },
  } as unknown as JSONSchema;
  const view = render(
    <Form ref={ref} jsonSchema={jsonSchema} defaultValue={{ rows }} />,
  );
  const list_ = view.container.querySelector<HTMLElement>('[data-path="/rows"]')!;
  const all = <T extends Element>(selector: string) => [
    ...list_.querySelectorAll<T>(selector),
  ];
  return {
    read: () => ref.current!.findNode('/rows')!.value,
    removes: () => all<HTMLButtonElement>('[title="remove item"]'),
    adds: () => all<HTMLButtonElement>('[title="add item"]'),
    fills: () => all<HTMLButtonElement>('[title="fill item"]'),
    slots: () =>
      all<HTMLInputElement>('input').filter(
        (input) => !input.closest('[data-path^="/rows/"]'),
      ),
  };
};

/** A position that nothing declares has no row, so the order of the rows is not the position in the array. */
describe('a tuple that leaves a place out', () => {
  it.each([
    { where: 'first', prefixItems: [, STRING], rows: ['x', 'y', 3], at: 0, left: ['x', '3'] },
    { where: 'in the middle', prefixItems: [STRING, , STRING], rows: ['x', 'y', 'z'], at: 1, left: ['x', 'y'] },
  ])('removes the row beside the button, the place being $where', ({ prefixItems, rows, at, left }) => {
    const list = renderList({ prefixItems, items: NUMBER }, rows);
    act(() => void fireEvent.click(list.removes()[at]));
    expect(list.read()).toEqual(left);
  });

  it.each([
    { written: 'prefixItems', tuple: { prefixItems: [, STRING], items: NUMBER } },
    { written: 'a list of items', tuple: { items: [, STRING], additionalItems: NUMBER } },
  ])('draws the empty positions behind what the array holds, each with its own input, the tuple being $written', ({ tuple }) => {
    const schema = { ...tuple, minItems: 2, maxItems: 2 };
    const list = renderList(schema, ['x']);
    expect(list.slots().map(({ type }) => type)).toEqual(['text']);
    act(() => void fireEvent.change(list.slots()[0], { target: { value: 'ab' } }));
    expect(list.read()).toEqual(['x', 'ab']);
    expect(document.activeElement?.closest('[data-path="/rows/1"]')).not.toBeNull();
    expect([list.slots(), list.fills(), list.adds()]).toEqual([[], [], []]);

    cleanup();
    const empty = renderList(schema, []);
    expect([empty.fills().length, empty.slots().map(({ type }) => type)]).toEqual([1, ['text']]);

    cleanup();
    const three = renderList({ ...tuple, minItems: 3 }, []);
    expect(three.slots().map(({ type }) => type)).toEqual(['text', 'number']);
  });
});
