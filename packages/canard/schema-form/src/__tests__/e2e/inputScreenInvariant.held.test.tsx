import { createRef, useRef, useState } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  SetValueOption,
  ValidationMode,
  isArrayNode,
} from '../../index';

afterEach(cleanup);

/**
 * Narrow an accessible match to the native input whose screen is under test.
 * @param element - Element found by the field path's label.
 * @returns The native input.
 */
function readInput(element: HTMLElement): HTMLInputElement {
  if (!(element instanceof HTMLInputElement))
    throw new Error('Expected a native text input');
  return element;
}

/** Present the default once and emit the actual text with its selection. */
const Text = ({ path, defaultValue, onChange }: FieldInputProps<string>) => (
  <input
    aria-label={path}
    defaultValue={defaultValue}
    onChange={(event) => onChange(event.target.value)}
  />
);

/**
 * Mount an uncontrolled editor under a parent that can hold, echo or reject its
 * children. The apply actions keep the focused child as the active element.
 * @param response - Immediate write policy of the parent.
 * @param derived - Whether a sibling can change the first field by formula.
 * @returns The form, caller handle and input observations.
 */
function mount(
  response: 'hold' | 'echo' | 'reject' | 'transform' | 'other' = 'hold',
  derived = false,
) {
  const ref = createRef<FormHandle>();
  const Parent = ({ ChildFields, onChange }: FieldInputProps) => {
    const pending = useRef<Record<string, unknown>>({});
    const [isShown, setIsShown] = useState(true);
    return (
      <>
        <button type="button" onClick={() => onChange(pending.current)}>
          Apply all
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({ a: pending.current.a }, SetValueOption.Merge)
          }
        >
          Apply a
        </button>
        <button type="button" onClick={() => setIsShown((shown) => !shown)}>
          Toggle
        </button>
        {isShown &&
          ChildFields.filter(({ field }) => field !== 'other').map((Child) => (
            <Child
              key={Child.key}
              onChange={(input) => {
                pending.current[Child.field] = input;
                if (response === 'hold') return;
                if (response === 'other') {
                  ref.current!.findNode('/other')!.setValue(input);
                  return;
                }
                const value =
                  response === 'echo'
                    ? input
                    : response === 'reject'
                      ? 'old'
                      : 'NEW';
                onChange({ [Child.field]: value }, SetValueOption.Merge);
              }}
            />
          ))}
      </>
    );
  };
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        options: { terminal: false },
        properties: {
          a: {
            type: 'string',
            controls: derived ? { derived: '../other' } : undefined,
          },
          b: { type: 'string' },
          other: { type: 'string' },
        },
      }}
      defaultValue={{ a: 'old', b: 'second', other: 'old' }}
      fieldInputMap={{ '': Parent, '/a': Text, '/b': Text }}
      validationMode={ValidationMode.None}
    />,
  );
  return {
    view,
    root: ref.current!.node!,
    input: (path = '/a') => readInput(view.getByLabelText(path)),
  };
}

/**
 * Type text with the caret and selection away from the end.
 * @param input - The current native element.
 * @param value - The text the plugin emits.
 */
function type(input: HTMLInputElement, value: string) {
  input.focus();
  fireEvent.change(input, {
    target: { value, selectionStart: 1, selectionEnd: 2 },
  });
}

/**
 * Verify the native element and the entire focused selection.
 * @param shown - The input currently found by its accessible label.
 * @param original - The element that emitted the value.
 * @param text - The expected native text.
 */
function expectKept(
  shown: HTMLInputElement,
  original: HTMLInputElement,
  text: string,
) {
  expect(shown.value).toBe(text);
  expect(shown === original).toBe(true);
  expect(document.activeElement === original).toBe(true);
  expect([shown.selectionStart, shown.selectionEnd]).toEqual([1, 2]);
}

/**
 * Verify that publication replaced the emitter with the field's value.
 * @param shown - The new native input.
 * @param original - The native input that emitted.
 * @param text - The published value now shown.
 */
function expectRefreshed(
  shown: HTMLInputElement,
  original: HTMLInputElement,
  text: string,
) {
  expect(shown.value).toBe(text);
  expect(shown === original).toBe(false);
  expect(document.activeElement === original).toBe(false);
}

it.each(['echo', 'hold', 'other'] as const)(
  'keeps the element and selection when the parent chooses to %s',
  (response) => {
    const { input } = mount(response);
    const a = input();
    type(a, 'draft');
    expectKept(input(), a, 'draft');
  },
);

it.each(['reject', 'transform'] as const)(
  'refreshes the input when the parent chooses to %s',
  (response) => {
    const { input } = mount(response);
    const a = input();
    type(a, 'draft');
    expectRefreshed(input(), a, response === 'reject' ? 'old' : 'NEW');
  },
);

it('keeps both held inputs when the parent applies them together later', async () => {
  const { input, root, view } = mount();
  const a = input();
  const b = input('/b');
  type(a, 'first');
  expectKept(input(), a, 'first');
  type(b, 'second draft');
  expectKept(input('/b'), b, 'second draft');
  await act(async () => {
    await Promise.resolve();
    view.getByText('Apply all').click();
  });
  expect(root.value).toEqual({ a: 'first', b: 'second draft' });
  expect(input().value).toBe('first');
  expect(input() === a).toBe(true);
  expectKept(input('/b'), b, 'second draft');
});

it('keeps the other held input when applying only one child by merge', () => {
  const { input, root, view } = mount();
  const a = input();
  const b = input('/b');
  type(a, 'first');
  type(b, 'second draft');
  fireEvent.click(view.getByText('Apply a'));
  expect(root.value).toEqual({ a: 'first', b: 'second', other: 'old' });
  expect(input().value).toBe('first');
  expect(input() === a).toBe(true);
  expectKept(input('/b'), b, 'second draft');
});

it('replaces the remembered emission on the next edit', () => {
  const { input, root } = mount();
  const a = input();
  type(a, 'first');
  expectKept(input(), a, 'first');
  type(a, 'latest');
  act(() => root.setValue({ a: 'first' }, SetValueOption.Merge));
  expectRefreshed(input(), a, 'first');
});

it('forgets a held emission when the input unmounts', () => {
  const { input, root, view } = mount();
  const a = input();
  type(a, 'draft');
  expectKept(input(), a, 'draft');
  fireEvent.click(view.getByText('Toggle'));
  expect(view.queryByLabelText('/a')).toBeNull();
  fireEvent.click(view.getByText('Toggle'));
  const mounted = input();
  expect(mounted.value).toBe('old');
  expect(mounted === a).toBe(false);
  mounted.focus();
  mounted.setSelectionRange(1, 2);
  act(() => root.setValue({ a: 'old', b: 'second', other: 'old' }));
  expectKept(input(), mounted, 'old');
});

it('refreshes a held child after an equal whole write of its ancestor', () => {
  const { input, root } = mount();
  const a = input();
  type(a, 'draft');
  expectKept(input(), a, 'draft');
  act(() => root.setValue({ a: 'old', b: 'second', other: 'old' }));
  expectRefreshed(input(), a, 'old');
});

it.each(['separate', 'batch'] as const)(
  'preserves the draft through an unrelated publication in a %s chain',
  (timing) => {
    const { input, root } = mount();
    const a = input();
    const writeOther = () =>
      root.setValue({ other: 'changed' }, SetValueOption.Merge);
    if (timing === 'batch') {
      act(() =>
        root.batch(() => {
          type(a, 'draft');
          writeOther();
        }),
      );
    } else {
      type(a, 'draft');
      act(writeOther);
    }
    expect(root.value).toEqual({ a: 'old', b: 'second', other: 'changed' });
    expectKept(input(), a, 'draft');
  },
);

it.each(['draft', 'formula'] as const)(
  'compares the held screen with %s written by a formula',
  (value) => {
    const { input, root } = mount('hold', true);
    const a = input();
    type(a, 'draft');
    expectKept(input(), a, 'draft');
    act(() => root.setValue({ other: value }, SetValueOption.Merge));
    if (value === 'draft') expectKept(input(), a, 'draft');
    else expectRefreshed(input(), a, 'formula');
  },
);

it('refreshes the stale screen of the same item when insertion moves it', () => {
  const ref = createRef<FormHandle>();
  const Parent = ({ ChildFields }: FieldInputProps) => (
    <>
      {ChildFields.map((Child) => (
        <Child key={Child.key} onChange={() => undefined} />
      ))}
    </>
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        options: { terminal: false },
        items: { type: 'string' },
      }}
      defaultValue={['first', 'old']}
      fieldInputMap={{ '': Parent }}
      fieldInputDefinitions={[{ test: { type: 'string' }, Component: Text }]}
      validationMode={ValidationMode.None}
    />,
  );
  const moved = readInput(view.getByLabelText('/1'));
  const list = ref.current!.node;
  if (!isArrayNode(list)) throw new Error('Expected an array');
  const item = list.find('/1');
  if (!item) throw new Error('Expected the item editor');
  type(moved, 'draft');
  expectKept(readInput(view.getByLabelText('/1')), moved, 'draft');
  act(() => list.insert(0, 'inserted'));
  expect(list.find('/2')).toBe(item);
  const replaced = readInput(view.getByLabelText('/2'));
  expectRefreshed(replaced, moved, 'old');
  replaced.focus();
  replaced.setSelectionRange(1, 2);
  act(() => item.setValue('old'));
  expectKept(readInput(view.getByLabelText('/2')), replaced, 'old');
});
