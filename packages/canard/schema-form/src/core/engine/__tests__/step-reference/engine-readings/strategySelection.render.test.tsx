import { createRef, useEffect, useState } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { createRenderValidator } from '@/schema-form/__tests__/helpers/createRenderValidator';
import { Form, type FormHandle } from '@/schema-form/components/Form';
import { setContext } from '@/schema-form/core/surface';
import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';
import type { FieldInputProps, JSONSchema } from '@/schema-form/types';

import { FieldNodeState, ValidationMode } from '../../../types/state';
import { step } from '../step';
import { expectStrategyRenderConstruction } from './fixtures/strategy/expectStrategyRenderConstruction';

afterEach(cleanup);

/** Report an actual input element so that focus and caret are part of the witness. */
function inputAt(
  view: ReturnType<typeof render>,
  name: string,
): HTMLInputElement {
  const node = view.getByRole('textbox', { name });
  if (!(node instanceof HTMLInputElement))
    throw new Error('Expected an input at ' + name);
  return node;
}

it.each([false, true])(
  'preserves the focused sibling and changes the delivered host input (controlled: %s)',
  async (controlled) => {
    const ref = createRef<FormHandle>();
    const mount = vi.fn();
    const remove = vi.fn();
    const onChange = vi.fn();
    /** The same mapped component owns the host input in both strategies. */
    const Host = ({ ChildFields, node }: FieldInputProps) => {
      useEffect(() => {
        mount();
        return () => remove();
      }, []);
      return (
        <>
          <input aria-label="host" defaultValue={JSON.stringify(node.value)} />
          {node.strategy === 'branch' &&
            ChildFields.map((Child) => <Child key={Child.key} />)}
        </>
      );
    };
    /** Retain a draft in either the component or the native input. */
    const Peer = ({ defaultValue, path }: FieldInputProps) => {
      const text = String(defaultValue ?? '');
      const [draft, setDraft] = useState(text);
      return (
        <input
          aria-label={path}
          value={controlled ? draft : undefined}
          defaultValue={controlled ? undefined : text}
          onChange={(event) => setDraft(event.currentTarget.value)}
        />
      );
    };
    const schema = {
      type: 'object',
      properties: {
        close: { type: 'boolean' },
        sibling: { type: 'string' },
        p: {
          type: 'object',
          controls: { resetInteraction: true },
          properties: { x: { type: 'string', minLength: 3 } },
        },
      },
      allOf: [
        {
          controls: { active: './close' },
          properties: { p: { type: 'object', options: { terminal: true } } },
        },
      ],
    } satisfies JSONSchema;
    const data = { close: false, sibling: 'seed', p: { x: 'ab' } };
    let reference = step(schema, undefined, { kind: 'load', value: data });
    expect(reference.readings.get('/p')?.strategy).toBe('branch');
    const view = expectStrategyRenderConstruction(
      'named host render controlled ' + controlled,
      ref,
      (onError) =>
        render(
          <Form
            ref={ref}
            jsonSchema={schema}
            defaultValue={data}
            validationMode={ValidationMode.OnRequest}
            validatorFactory={createRenderValidator()}
            fieldInputMap={{ '/p': Host, '/sibling': Peer }}
            onChange={onChange}
            onError={onError}
          />,
        ),
    );
    if (!view) return;
    const handle = ref.current!;
    const root = handle.node!;
    const host = handle.findNode('/p')!;
    const first = inputAt(view, 'host');
    const sibling = inputAt(view, '/sibling');
    fireEvent.change(sibling, { target: { value: 'abc' } });
    act(() => sibling.focus());
    sibling.setSelectionRange(1, 2);
    const selector = handle.findNode('/close')!;
    const child = handle.findNode('/p/x');
    const output = host.outputValue;
    const revision = host.revision();
    mount.mockClear();
    remove.mockClear();
    onChange.mockClear();
    act(() =>
      root.batch(() => {
        selector.setValue(true);
        expect(handle.findNode('/p')?.strategy).toBe('terminal');
        expect(handle.findNode('/p/x')).toBeNull();
        selector.setValue(false);
        expect(handle.findNode('/p')?.strategy).toBe('branch');
      }),
    );
    reference = step(schema, reference.state, {
      kind: 'batch',
      writes: [
        { path: '/close', value: true },
        { path: '/close', value: false },
      ],
    });
    expect(handle.getValue()).toEqual(reference.readings.get('')?.output);
    expect(handle.findNode('/p')).toBe(host);
    expect(host.outputValue).toBe(output);
    expect(host.revision()).toBeGreaterThanOrEqual(revision);
    expect(handle.findNode('/p/x')).not.toBe(child);
    expect(inputAt(view, 'host')).toBe(first);
    expect(mount).toHaveBeenCalledTimes(0);
    expect(remove).toHaveBeenCalledTimes(0);
    expect(onChange).toHaveBeenCalledTimes(0);
    act(() => selector.setValue(true));
    reference = step(schema, reference.state, { path: '/close', value: true });
    expect(handle.getValue()).toEqual(reference.readings.get('')?.output);
    expect(handle.findNode('/p')).toBe(host);
    expect(host.outputValue).toBe(output);
    expect(host.revision()).toBeGreaterThan(revision);
    expect(handle.findNode('/p/x')).toBeNull();
    expect(inputAt(view, 'host')).not.toBe(first);
    expect(mount).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(inputAt(view, '/sibling')).toBe(sibling);
    expect(document.activeElement).toBe(sibling);
    expect([
      sibling.value,
      sibling.selectionStart,
      sibling.selectionEnd,
    ]).toEqual(['abc', 1, 2]);
    await act(async () => {
      await handle.validate();
    });
    expect(host.errors.map(({ dataPath }) => dataPath)).toEqual(['/p/x']);
    act(() =>
      host.setState({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      }),
    );
    act(() => selector.setValue(false));
    await act(async () => {
      await handle.validate();
    });
    expect(
      handle.findNode('/p/x')?.errors.map(({ dataPath }) => dataPath),
    ).toEqual(['/p/x']);
    expect(host.errors).toEqual([]);
    expect(host.state[FieldNodeState.Edited]).toBe(true);
    expect(host.state[FieldNodeState.Touched]).toBe(true);
    expect(mount).toHaveBeenCalledTimes(2);
    expect(remove).toHaveBeenCalledTimes(2);
  },
);

it('replaces the root mapped input exactly once when its strategy changes at equal JSON', () => {
  const ref = createRef<FormHandle>();
  const mount = vi.fn();
  const remove = vi.fn();
  const onChange = vi.fn();
  /** Render actual child proxies when the mapped root is a branch. */
  const Input = ({ ChildFields, node }: FieldInputProps) => {
    useEffect(() => {
      mount();
      return () => remove();
    }, []);
    return (
      <>
        <input
          aria-label="root input"
          defaultValue={JSON.stringify(node.value)}
        />
        {node.strategy === 'branch' &&
          ChildFields.map((Child) => <Child key={Child.key} />)}
      </>
    );
  };
  const schema = {
    type: 'object',
    properties: { text: { type: 'string' } },
    allOf: [{ controls: { active: '@.close' }, options: { terminal: true } }],
  } satisfies JSONSchema;
  const data = { text: 'abc' };
  const context = { close: false };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: data,
    context,
  });
  const closed = step(schema, loaded.state, {
    kind: 'context',
    value: { close: true },
  });
  expect(loaded.readings.get('')?.strategy).toBe('branch');
  expect(closed.readings.get('')?.strategy).toBe('terminal');
  expect(closed.readings.get('')?.output).toEqual(
    loaded.readings.get('')?.output,
  );
  const view = expectStrategyRenderConstruction(
    'root mapped editor',
    ref,
    (onError) =>
      render(
        <Form
          ref={ref}
          jsonSchema={schema}
          defaultValue={data}
          context={context}
          validationMode={ValidationMode.None}
          fieldInputMap={{ '': Input }}
          onChange={onChange}
          onError={onError}
        />,
      ),
  );
  if (!view) return;
  const root = ref.current!.node!;
  const first = inputAt(view, 'root input');
  const output = root.outputValue;
  onChange.mockClear();
  act(() => setContext(root, { close: true }));
  expect(root.strategy).toBe('terminal');
  expect(ref.current!.node).toBe(root);
  expect(root.find('/text')).toBeNull();
  expect(root.outputValue).toBe(output);
  expect(inputAt(view, 'root input')).not.toBe(first);
  expect(mount).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledTimes(0);
});

it('gives a named inline editor the children supplied by an explicit branch veto', () => {
  const ref = createRef<FormHandle>();
  /** A declaration-local editor that also handles a selected branch. */
  const Editor = ({ ChildFields, node }: FieldInputProps) => (
    <section aria-label="inline editor">
      <output>{node.strategy}</output>
      {node.strategy === 'branch' &&
        ChildFields.map((Child) => <Child key={Child.key} />)}
    </section>
  );
  const schema = {
    type: 'object',
    properties: {
      veto: { type: 'boolean' },
      p: {
        type: 'object',
        options: { terminal: undefined },
        presentation: { FieldInput: Editor },
        properties: { x: { type: 'string' } },
      },
    },
    allOf: [
      {
        controls: { active: './veto' },
        properties: { p: { type: 'object', options: { terminal: false } } },
      },
    ],
  } satisfies JSONSchema;
  const data = { veto: false, p: { x: 'ab' } };
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: data },
    {
      terminalVerdict: (declaration) =>
        declaration === schema.properties.p ||
        (typeof declaration.presentation === 'object' &&
          declaration.presentation !== null &&
          'FieldInput' in declaration.presentation &&
          declaration.presentation.FieldInput === Editor),
    },
  );
  const opened = step(schema, loaded.state, { path: '/veto', value: true });
  expect(loaded.readings.get('/p')?.strategy).toBe('terminal');
  expect(opened.readings.get('/p')?.strategy).toBe('branch');
  expect(isRenderTerminal(schema.properties.p)).toBe(true);
  const view = expectStrategyRenderConstruction(
    'inline editor branch veto',
    ref,
    (onError) =>
      render(
        <Form
          ref={ref}
          jsonSchema={schema}
          defaultValue={data}
          onError={onError}
          validationMode={ValidationMode.None}
        />,
      ),
  );
  if (!view) return;
  const host = ref.current!.findNode('/p')!;
  expect(view.getByLabelText('inline editor').textContent).toBe('terminal');
  expect(ref.current!.findNode('/p/x')).toBeNull();
  act(() => ref.current!.findNode('/veto')!.setValue(true));
  expect(ref.current!.findNode('/p')).toBe(host);
  expect(view.getByLabelText('inline editor').textContent).toBe('branch');
  expect(ref.current!.findNode('/p/x')?.value).toBe('ab');
  expect(ref.current!.getValue()).toEqual(opened.readings.get('')?.output);
});

it('keeps a path-mapped editor in place when an abstaining contributor changes', () => {
  const ref = createRef<FormHandle>();
  /** A mapped input receives ordinary branch children without stating a vote. */
  const Mapped = ({ node, ChildFields }: FieldInputProps) => (
    <>
      <input aria-label="mapped editor" defaultValue={String(node.strategy)} />
      {ChildFields.map((Child) => (
        <Child key={Child.key} />
      ))}
    </>
  );
  const schema = {
    type: 'object',
    properties: {
      facet: { type: 'boolean' },
      p: { type: 'object', properties: { x: { type: 'string' } } },
    },
    allOf: [
      {
        controls: { active: './facet' },
        properties: { p: { title: 'Selected' } },
      },
    ],
  } satisfies JSONSchema;
  const data = { facet: false, p: { x: 'abc' } };
  const loaded = step(schema, undefined, { kind: 'load', value: data });
  const selected = step(schema, loaded.state, { path: '/facet', value: true });
  const view = expectStrategyRenderConstruction(
    'path-only editor abstains',
    ref,
    (onError) =>
      render(
        <Form
          ref={ref}
          jsonSchema={schema}
          defaultValue={data}
          onError={onError}
          fieldInputMap={{ '/p': Mapped }}
          validationMode={ValidationMode.None}
        />,
      ),
  );
  if (!view) return;
  const element = inputAt(view, 'mapped editor');
  const host = ref.current!.findNode('/p');
  const child = ref.current!.findNode('/p/x');
  expect(host?.strategy).toBe(loaded.readings.get('/p')?.strategy);
  act(() => ref.current!.findNode('/facet')!.setValue(true));
  expect(inputAt(view, 'mapped editor')).toBe(element);
  expect(ref.current!.findNode('/p')).toBe(host);
  expect(ref.current!.findNode('/p/x')).toBe(child);
  expect(host?.strategy).toBe(selected.readings.get('/p')?.strategy);
  expect(ref.current!.getValue()).toEqual(selected.readings.get('')?.output);
});
