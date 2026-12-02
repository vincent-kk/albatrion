import { createRef, useEffect, useState } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRenderValidator } from '@/schema-form/__tests__/helpers/createRenderValidator';
import { Form, type FormHandle } from '@/schema-form/components/Form';
import { EXTERNAL_VALUE_REVISION } from '@/schema-form/constants/externalValueRevision';
import { setContext } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';
import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';
import type { FieldInputProps, JSONSchema } from '@/schema-form/types';

import { FieldNodeState, ValidationMode } from '../../../types/state';
import { step } from '../step';
import { createStrategyRenderJudge } from './fixtures/strategy/createStrategyRenderJudge';
import { expectStrategyRenderConstruction } from './fixtures/strategy/expectStrategyRenderConstruction';
import type { StrategyMode } from './fixtures/strategy/types';

/** Mode injected at the internal construction seam for the real Form mount. */
const fixture = vi.hoisted((): { mode: StrategyMode } => ({ mode: 'public' }));

vi.mock('@/schema-form/core/surface', async (importOriginal) => {
  const core =
    await importOriginal<typeof import('@/schema-form/core/surface')>();
  return {
    ...core,
    buildFieldNodeTree: (
      props: Parameters<typeof core.buildFieldNodeTree>[0],
    ) =>
      core.buildFieldNodeTree({
        ...props,
        useSelectedStrategy: fixture.mode === 'selected',
      }),
  };
});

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

describe.each(['public', 'selected'] as const)('%s strategy', (mode) => {
  const judge = createStrategyRenderJudge(mode, 5);
  beforeEach(() => {
    cleanup();
    fixture.mode = mode;
  });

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
            <input
              aria-label="host"
              value={controlled ? JSON.stringify(node.value) : undefined}
              defaultValue={controlled ? undefined : JSON.stringify(node.value)}
              readOnly
            />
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
            presentation: { controlled },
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
      const form = 'named host render controlled ' + controlled;
      const view = expectStrategyRenderConstruction(
        judge,
        form,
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
      let closedInBatch = false;
      act(() =>
        root.batch(() => {
          selector.setValue(true);
          closedInBatch = judge(
            form,
            '1 batch member 1 write /close',
            '/p',
            {
              strategy: host.strategy,
              hasChild: handle.findNode('/p/x') !== null,
            },
            { strategy: 'terminal', hasChild: false },
          );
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
      const retiredAfterBatch = judge(
        form,
        '1 batch delivery',
        '/p/x',
        { childRetired: handle.findNode('/p/x') !== child },
        { childRetired: true },
      );
      expect(inputAt(view, 'host')).toBe(first);
      expect(mount).toHaveBeenCalledTimes(0);
      expect(remove).toHaveBeenCalledTimes(0);
      expect(onChange).toHaveBeenCalledTimes(0);
      act(() => selector.setValue(true));
      reference = step(schema, reference.state, {
        path: '/close',
        value: true,
      });
      expect(handle.getValue()).toEqual(reference.readings.get('')?.output);
      expect(handle.findNode('/p')).toBe(host);
      expect(host.outputValue).toBe(output);
      const closed = judge(
        form,
        '2 write /close delivery',
        '/p',
        {
          strategy: host.strategy,
          hasChild: handle.findNode('/p/x') !== null,
          inputReplaced: inputAt(view, 'host') !== first,
          mounts: mount.mock.calls.length,
          unmounts: remove.mock.calls.length,
        },
        {
          strategy: reference.readings.get('/p')?.strategy,
          hasChild: reference.readings.get('/p/x')?.isLive === true,
          inputReplaced: true,
          mounts: 1,
          unmounts: 1,
        },
      );
      if (closed) expect(host.revision()).toBeGreaterThan(revision);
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
      const routed = judge(
        form,
        '3 validate',
        '/p',
        { issuePaths: host.errors.map(({ dataPath }) => dataPath) },
        { issuePaths: ['/p/x'] },
      );
      if (!(closedInBatch && retiredAfterBatch && closed && routed)) return;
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
    const form = 'root mapped editor';
    const view = expectStrategyRenderConstruction(judge, form, ref, (onError) =>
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
    if (
      !judge(
        form,
        '1 context',
        '',
        {
          strategy: root.strategy,
          inputReplaced: inputAt(view, 'root input') !== first,
        },
        { strategy: closed.readings.get('')?.strategy, inputReplaced: true },
      )
    )
      return;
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
    const form = 'inline editor branch veto';
    const view = expectStrategyRenderConstruction(judge, form, ref, (onError) =>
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
    if (
      !judge(
        form,
        '1 write /veto',
        '/p',
        { strategy: host.strategy },
        { strategy: opened.readings.get('/p')?.strategy },
      )
    )
      return;
    expect(ref.current!.findNode('/p')).toBe(host);
    const editor = view.getByLabelText('inline editor');
    expect(editor.querySelector('output')?.textContent).toBe('branch');
    expect(editor.contains(view.getByLabelText('x'))).toBe(true);
    expect(ref.current!.findNode('/p/x')?.value).toBe('ab');
    expect(ref.current!.getValue()).toEqual(opened.readings.get('')?.output);
  });

  it('keeps a path-mapped editor in place when an abstaining contributor changes', () => {
    const ref = createRef<FormHandle>();
    /** A mapped input receives ordinary branch children without stating a vote. */
    const Mapped = ({ node, ChildFields }: FieldInputProps) => (
      <>
        <input
          aria-label="mapped editor"
          defaultValue={String(node.strategy)}
        />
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
    const selected = step(schema, loaded.state, {
      path: '/facet',
      value: true,
    });
    const view = expectStrategyRenderConstruction(
      judge,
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
});

it('switches the fallback label and child ownership with the delivered strategy', async () => {
  fixture.mode = 'selected';
  const ref = createRef<FormHandle>();
  const mount = vi.fn();
  const remove = vi.fn();
  const onError = vi.fn();
  const Mapped = ({ node, inputId, labelId, ChildFields }: FieldInputProps) => {
    useEffect(() => {
      mount();
      return () => remove();
    }, []);
    return (
      <>
        <input
          id={inputId}
          aria-labelledby={node.strategy === 'branch' ? labelId : undefined}
          data-child-count={ChildFields.length}
        />
        {node.strategy === 'branch' &&
          ChildFields.map((Child) => <Child key={Child.key} />)}
      </>
    );
  };
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          host: {
            type: 'object',
            properties: { child: { type: 'string' } },
          },
        },
        allOf: [
          {
            controls: { active: '@.close' },
            properties: {
              host: { type: 'object', options: { terminal: true } },
            },
          },
        ],
      }}
      context={{ close: false }}
      defaultValue={{ host: { child: 'kept' } }}
      fieldInputMap={{ '/host': Mapped }}
      validationMode={ValidationMode.None}
      onError={onError}
    />,
  );
  const root = ref.current!.node!;
  const host = root.find('/host')!;
  const branch = inputAt(view, 'host');
  const legend = view.getByText('host', { selector: 'legend' });
  expect(branch.getAttribute('aria-labelledby')).toBe(legend.id);
  expect(branch.dataset.childCount).toBe('1');
  expect(mount).toHaveBeenCalledTimes(1);
  const beforeEdits = host.revision(EXTERNAL_VALUE_REVISION);
  act(() => root.find('/host/child')!.setValue('intermediate'));
  act(() => root.find('/host/child')!.setValue('kept'));
  const beforeClose = host.revision(EXTERNAL_VALUE_REVISION);
  expect(beforeClose).toBeGreaterThan(beforeEdits);
  expect(inputAt(view, 'host')).toBe(branch);

  await act(async () => setContext(root, { close: true }));
  const terminal = inputAt(view, 'host');
  const label = view.getByText('host', { selector: 'label' });
  expect(label.getAttribute('for')).toBe(terminal.id);
  expect(terminal.id).toBe(branch.id);
  expect(terminal).not.toBe(branch);
  expect(terminal.dataset.childCount).toBe('0');
  expect(root.find('/host/child')).toBeNull();
  expect(host.revision(EXTERNAL_VALUE_REVISION)).toBe(beforeClose);
  expect(mount).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(onError.mock.calls.map(([record]) => record.code)).toContain(
    FormWarningCode.ChildFieldsReadOnTerminal,
  );

  await act(async () => setContext(root, { close: false }));
  const reopened = inputAt(view, 'host');
  expect(reopened).not.toBe(terminal);
  expect(reopened.getAttribute('aria-labelledby')).toBe(legend.id);
  expect(reopened.dataset.childCount).toBe('1');
  expect(root.find('/host')).toBe(host);
  expect(root.find('/host/child')?.value).toBe('kept');
  expect(host.revision(EXTERNAL_VALUE_REVISION)).toBe(beforeClose);
  expect(mount).toHaveBeenCalledTimes(3);
  expect(remove).toHaveBeenCalledTimes(2);
});
