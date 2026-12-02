import { Suspense, createRef, useState } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { isDeepStrictEqual } from 'node:util';
import { afterEach, expect, it, vi } from 'vitest';

import { HiddenFormGate } from '@/schema-form/__tests__/helpers/HiddenFormGate';
import { Form, type FormHandle } from '@/schema-form/components/Form';
import {
  FieldNodeEventType,
  ValidationMode,
  isArrayNode,
  setContext,
} from '@/schema-form/core';
import type {
  FieldInputProps,
  FieldRendererProps,
  JSONSchema,
} from '@/schema-form/types';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type InputKind = 'leaf' | 'controlled' | 'attached' | 'detached' | 'whole';
type Identity = 'kept' | 'remounted' | 'entered';
type Result = readonly [request: boolean, identity: Identity];

/** Endpoint facts available to the refresh definition. */
type DefinitionInputs = {
  live: boolean;
  touched: boolean;
  inReset: boolean;
  lastGiven: unknown;
  lastEmission?: { reading: unknown; sourceHoldsIt: boolean };
  reading: unknown;
  kind: InputKind;
};

/**
 * Apply sentences 1–4 to one render observation.
 * @param inputs - Facts at the operation's endpoints and the input's ownership.
 * @returns Whether the existing field requests refresh, and the input identity.
 */
function predict({
  live,
  touched,
  inReset,
  lastGiven,
  lastEmission,
  reading,
  kind,
}: DefinitionInputs): Result {
  const shown = lastEmission
    ? lastEmission.sourceHoldsIt
      ? reading
      : lastEmission.reading
    : lastGiven;
  const request =
    live && (inReset || (touched && !isDeepStrictEqual(reading, shown)));
  const mayRemount = kind === 'leaf' || kind === 'whole';
  return [
    request,
    !live ? 'entered' : request && mayRemount ? 'remounted' : 'kept',
  ];
}

/**
 * Mount a relayed input whose children can detach while the input stays in place.
 * @param kind - Input declaration and child ownership used in the cell.
 * @param schema - Root object schema containing the target.
 * @param defaultValue - Data supplied to the root at mount.
 * @returns The mounted form and access to the value and callbacks given to its target.
 */
function mountTarget(
  kind: InputKind,
  schema: JSONSchema,
  defaultValue: Record<string, unknown>,
) {
  const handle = createRef<FormHandle>();
  let onChange: FieldInputProps['onChange'] | undefined;
  let lastGiven: unknown;
  let hide: ((hidden: boolean) => void) | undefined;
  const drawsChildren = kind === 'attached' || kind === 'detached';
  const Input = (props: FieldInputProps) => {
    const [hidden, setHidden] = useState(false);
    hide = setHidden;
    onChange = props.onChange;
    lastGiven = kind === 'controlled' ? props.value : props.defaultValue;
    return (
      <section data-testid="input">
        {drawsChildren && (
          <Suspense fallback={<span>hidden</span>}>
            {props.ChildFields.map((Child) => (
              <Child key={Child.key} />
            ))}
            <HiddenFormGate hidden={hidden} />
          </Suspense>
        )}
      </section>
    );
  };
  const Relay = ({ Input }: FieldRendererProps) => (
    <Input onChange={() => {}} />
  );
  const view = render(
    <Form
      ref={handle}
      jsonSchema={schema}
      defaultValue={defaultValue}
      validationMode={ValidationMode.None}
      fieldInputMap={{ '/target': Input }}
      onError={vi.fn()}
    >
      <Form.Field path="/target" FieldRenderer={Relay} />
    </Form>,
  );
  const form = handle.current;
  const root = form?.node;
  if (!form || !root) throw Error('Expected a mounted form');
  return {
    view,
    form,
    root,
    find(path: string) {
      const field = root.find(path);
      if (!field) throw Error('Expected ' + path);
      return field;
    },
    emit(value: unknown) {
      if (!onChange) throw Error('Expected an input emitter');
      onChange(value);
    },
    hideChildren() {
      if (!hide) throw Error('Expected a child visibility control');
      hide(true);
    },
    lastGiven: () => lastGiven,
  };
}

it('implements the publication refresh definition and preserves the explicit command', () => {
  vi.stubGlobal('reportError', vi.fn());
  for (const kind of [
    'leaf',
    'controlled',
    'attached',
    'detached',
    'whole',
  ] as const) {
    for (const event of [
      'field',
      'ancestor',
      'descendant',
      'reaction',
      'equal',
      'equal with emission',
      'load changed',
      'load equal',
      'reset changed',
      'reset changed with matching emission',
      'reset equal',
      'reset equal with emission',
      'entry',
      'budget changed',
      'budget equal',
      'computed',
      'explicit',
    ] as const) {
      const isList = kind !== 'leaf' && kind !== 'controlled';
      const drawsChildren = kind === 'attached' || kind === 'detached';
      if (
        (!isList && event === 'descendant') ||
        (!drawsChildren && event === 'explicit')
      )
        continue;
      const reading = (value: number) => (isList ? [value] : value);
      const target: JSONSchema = {
        ...(isList
          ? { type: 'array', items: { type: 'number' } }
          : { type: 'number' }),
        controls: {
          active: '../open',
          disabled: '../disabled',
        },
        presentation: { controlled: kind === 'controlled' },
      };
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          target,
          open: { type: 'boolean' },
          disabled: { type: 'boolean' },
          reaction: {
            type: 'boolean',
            controls: {
              injectTo: (value) =>
                value === true ? { '/target': reading(2) } : {},
            },
          },
          budget: {
            type: 'number',
            controls: {
              injectTo: (value) =>
                typeof value === 'number' && value > 0
                  ? { '/budget': value + 1 }
                  : {},
            },
          },
        },
      };
      const { form, root, view, find, emit, hideChildren, lastGiven } =
        mountTarget(kind, schema, {
          target: reading(1),
          open: event !== 'entry',
          disabled: false,
          reaction: false,
          budget: 0,
        });
      let emission: { value: unknown } | undefined;
      const before = view.queryByTestId('input');
      if (event !== 'entry') {
        expect(before).not.toBeNull();
        if (
          event === 'reset changed' ||
          event === 'load changed' ||
          event === 'reset changed with matching emission'
        )
          act(() => find('/target').setValue(reading(2)));
        if (kind === 'detached') act(hideChildren);
        if (event.includes('emission')) {
          const emitted = reading(
            event === 'reset changed with matching emission' ? 1 : 3,
          );
          emission = { value: emitted };
          act(() => emit(emitted));
          expect(find('/target').value).toEqual(
            reading(event === 'reset changed with matching emission' ? 2 : 1),
          );
        }
      }
      const input = view.queryByTestId('input');
      const suppliedReading = lastGiven();
      const revision =
        root.find('/target')?.revision(FieldNodeEventType.RequestRefresh) ?? 0;
      switch (event) {
        case 'field':
          act(() => find('/target').setValue(reading(2)));
          break;
        case 'ancestor':
          act(() => form.setValue({ target: reading(2), open: true }));
          break;
        case 'descendant':
          act(() => find('/target/0').setValue(2));
          break;
        case 'reaction':
          act(() => find('/reaction').setValue(true));
          break;
        case 'equal':
        case 'equal with emission':
          act(() => find('/target').setValue(reading(1)));
          break;
        case 'load changed':
        case 'load equal':
          act(() => form.reset());
          break;
        case 'reset changed':
        case 'reset changed with matching emission':
        case 'reset equal':
        case 'reset equal with emission':
          act(() => find('/target').resetSubtree());
          break;
        case 'entry':
          act(() => find('/open').setValue(true));
          break;
        case 'budget changed':
        case 'budget equal':
          act(() => {
            expect(() =>
              form.setValue({
                target: reading(event === 'budget changed' ? 2 : 1),
                open: true,
                budget: 1,
              }),
            ).toThrow();
          });
          break;
        case 'computed':
          act(() => find('/disabled').setValue(true));
          break;
        case 'explicit':
          act(() => form.refresh('/target'));
          break;
      }
      const after = view.getByTestId('input');
      const requested =
        find('/target').revision(FieldNodeEventType.RequestRefresh) > revision;

      const inReset = event.startsWith('reset ') || event.startsWith('load ');
      const field = find('/target');
      const today: Result = [
        requested,
        !input ? 'entered' : after === input ? 'kept' : 'remounted',
      ];
      const definition: Result =
        event === 'explicit'
          ? [true, kind === 'attached' ? 'kept' : 'remounted']
          : predict({
              live: input !== null,
              touched: event !== 'computed' && event !== 'entry',
              inReset,
              lastGiven: suppliedReading,
              lastEmission: emission && {
                reading: emission.value,
                sourceHoldsIt: isDeepStrictEqual(emission.value, field.source),
              },
              reading: field.value,
              kind,
            });
      expect.soft(today, event + ' / ' + kind).toEqual(definition);
      if (event === 'explicit' && kind === 'attached') {
        act(hideChildren);
        act(() => find('/disabled').setValue(true));
        expect
          .soft(view.getByTestId('input'), 'explicit after detach / attached')
          .not.toBe(after);
      }
      view.unmount();
    }
  }
  const handle = createRef<FormHandle>();
  const RawNumber = ({ defaultValue, onChange }: FieldInputProps) => (
    <input
      aria-label="Numeric text"
      defaultValue={String(defaultValue)}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
  const converted = render(
    <Form
      ref={handle}
      jsonSchema={{ type: 'number' }}
      defaultValue={1}
      fieldInputMap={{ '': RawNumber }}
      validationMode={ValidationMode.None}
    />,
  );
  const node = handle.current?.node;
  if (!node) throw Error('Expected the numeric field');
  const input = converted.getByRole('textbox');
  fireEvent.change(input, { target: { value: '2' } });
  expect([node.value, node.source]).toEqual([2, '2']);
  expect(converted.getByRole('textbox')).toBe(input);
  const revision = node.revision(FieldNodeEventType.RequestRefresh);
  act(() => node.setValue(2));
  expect([node.value, node.source]).toEqual([2, '2']);
  expect
    .soft(
      [
        node.revision(FieldNodeEventType.RequestRefresh) > revision,
        converted.getByRole('textbox') === input ? 'kept' : 'remounted',
      ],
      'equal with converted emission / leaf',
    )
    .toEqual(
      predict({
        live: true,
        touched: true,
        inReset: false,
        lastGiven: 1,
        lastEmission: { reading: 2, sourceHoldsIt: node.source === '2' },
        reading: node.value,
        kind: 'leaf',
      }),
    );
  converted.unmount();
  checkEmissionVariants();
  checkConvertedTextEmissions();
  checkObjectEmissions();
  checkArrayMembership();
  checkStrategyChange();
});

/**
 * Check one cell while allowing the remaining cells to run after a discrepancy.
 * @param cell - Stable name of the observed form and operation.
 * @param today - Request and identity observed at the end of the operation.
 * @param definition - Request and identity predicted from the fixture's readings.
 */
function checkCell(cell: string, today: Result, definition: Result): void {
  expect.soft(today, cell).toEqual(definition);
}

/** Exercise the admissible source, reading and emission relations on an equal write. */
function checkEmissionVariants() {
  for (const kind of [
    'leaf',
    'controlled',
    'attached',
    'detached',
    'whole',
  ] as const) {
    for (const {
      source,
      emission,
      emissionReading,
      held,
      equal,
      converted,
    } of [
      {
        source: 2,
        emission: 2,
        emissionReading: 2,
        held: true,
        equal: true,
        converted: false,
      },
      {
        source: 2,
        emission: 3,
        emissionReading: 3,
        held: false,
        equal: false,
        converted: false,
      },
      {
        source: '2',
        emission: '2',
        emissionReading: 2,
        held: true,
        equal: false,
        converted: true,
      },
      {
        source: '2',
        emission: 2,
        emissionReading: 2,
        held: false,
        equal: true,
        converted: true,
      },
      {
        source: 2,
        emission: '2',
        emissionReading: 2,
        held: false,
        equal: false,
        converted: true,
      },
      {
        source: '2',
        emission: '3',
        emissionReading: 3,
        held: false,
        equal: false,
        converted: true,
      },
    ]) {
      const leaf = kind === 'leaf' || kind === 'controlled';
      const wrap = (value: string | number) => (leaf ? value : [value]);
      const target: JSONSchema = {
        ...(leaf
          ? { type: 'number' }
          : { type: 'array', items: { type: 'number' } }),
        presentation: { controlled: kind === 'controlled' },
      };
      const { view, find, emit, lastGiven, hideChildren } = mountTarget(
        kind,
        { type: 'object', properties: { target } },
        { target: wrap(source) },
      );
      const field = find('/target');
      const cell = [
        'equal write with emission',
        kind,
        held ? 'held' : 'unheld',
        equal ? 'equal to reading' : 'unequal to reading',
        converted ? 'converted' : 'unconverted',
        source === 2 && emission === '2' ? 'numeric source' : '',
      ]
        .filter(Boolean)
        .join(' / ');
      expect(field.source, cell).toEqual(wrap(source));
      expect(field.value, cell).toEqual(wrap(2));
      if (kind === 'detached') act(hideChildren);
      const value = wrap(emission);
      const priorElement = view.getByTestId('input');
      const priorRevision = field.revision(FieldNodeEventType.RequestRefresh);
      act(() => emit(value));
      expect(view.getByTestId('input'), cell).toBe(priorElement);
      expect(field.revision(FieldNodeEventType.RequestRefresh), cell).toBe(
        priorRevision,
      );
      const input = view.getByTestId('input');
      const suppliedReading = lastGiven();
      const revision = field.revision(FieldNodeEventType.RequestRefresh);
      act(() => field.setValue(wrap(2)));
      expect(field.source, cell).toEqual(wrap(source));
      expect(field.value, cell).toEqual(wrap(2));
      expect(isDeepStrictEqual(field.source, value), cell).toBe(held);
      expect(isDeepStrictEqual(field.value, value), cell).toBe(equal);
      checkCell(
        cell,
        [
          field.revision(FieldNodeEventType.RequestRefresh) > revision,
          view.getByTestId('input') === input ? 'kept' : 'remounted',
        ],
        predict({
          live: true,
          touched: true,
          inReset: false,
          lastGiven: suppliedReading,
          lastEmission: {
            reading: wrap(emissionReading),
            sourceHoldsIt: held,
          },
          reading: field.value,
          kind,
        }),
      );
      view.unmount();
    }
  }
}

/** Compare native text, its known field reading and the request produced by a relay. */
function checkConvertedTextEmissions() {
  for (const { label, type, initial, steps, relay } of [
    {
      label: 'parent relays numeric text',
      type: 'number',
      initial: 0,
      steps: [
        { text: '2', reading: 2 },
        { text: '25', reading: 25 },
      ],
      relay: true,
    },
    {
      label: 'rejected numeric text then equal write',
      type: 'number',
      initial: 2,
      steps: [{ text: '2', reading: 2 }],
      relay: false,
    },
    {
      label: 'rejected boolean text then equal write',
      type: 'boolean',
      initial: true,
      steps: [{ text: 'true', reading: true }],
      relay: false,
    },
    {
      label: 'rejected decimal spelling then equal write',
      type: 'number',
      initial: 2,
      steps: [{ text: '2.0', reading: 2 }],
      relay: false,
    },
    {
      label: 'rejected unreadable text then equal write',
      type: 'number',
      initial: 2,
      steps: [{ text: 'x', reading: undefined }],
      relay: false,
    },
  ] as const) {
    const ref = createRef<FormHandle>();
    const Text = ({ defaultValue, onChange }: FieldInputProps) => (
      <input
        defaultValue={String(defaultValue)}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    );
    const Relay = ({ Input }: FieldRendererProps) => (
      <Input
        onChange={(value) => {
          if (relay && typeof value === 'string')
            ref.current?.findNode('/target')?.setValue(Number(value));
        }}
      />
    );
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{ type: 'object', properties: { target: { type } } }}
        defaultValue={{ target: initial }}
        fieldInputMap={{ '/target': Text }}
        validationMode={ValidationMode.None}
      >
        <Form.Field path="/target" FieldRenderer={Relay} />
      </Form>,
    );
    const field = ref.current?.findNode('/target');
    if (!field) throw Error('Expected the text input field');
    for (const { text, reading } of steps) {
      const input = view.getByRole('textbox');
      if (!(input instanceof HTMLInputElement))
        throw Error('Expected native input');
      if (input.value === text) input.value = '';
      input.focus();
      const lastGiven = field.value;
      const revision = field.revision(FieldNodeEventType.RequestRefresh);
      fireEvent.change(input, { target: { value: text } });
      if (!relay) act(() => field.setValue(initial));
      expect(field.source).toBe(relay ? reading : initial);
      const definition = predict({
        live: true,
        touched: true,
        inReset: false,
        lastGiven,
        lastEmission: { reading, sourceHoldsIt: false },
        reading: field.value,
        kind: 'leaf',
      });
      const cell = label + ' / ' + text;
      const shown = view.getByRole('textbox');
      checkCell(
        cell,
        [
          field.revision(FieldNodeEventType.RequestRefresh) > revision,
          shown === input ? 'kept' : 'remounted',
        ],
        definition,
      );
      expect
        .soft(shown, cell)
        .toHaveProperty('value', definition[0] ? String(initial) : text);
      if (!definition[0]) expect.soft(document.activeElement, cell).toBe(input);
    }
    view.unmount();
  }
}

/** Object emission readings traverse live child positions and leave opaque data alone. */
function checkObjectEmissions() {
  const schema = {
    type: 'object',
    properties: {
      target: {
        type: 'object',
        properties: {
          amount: { type: 'number' },
          opaque: { type: 'object', options: { terminal: true } },
        },
      },
    },
  } satisfies JSONSchema;
  for (const opaque of [{ inner: '3' }, { inner: 3 }]) {
    const source = { amount: 2, opaque: { inner: '3' }, extra: '4' };
    const { view, find, emit } = mountTarget('whole', schema, {
      target: source,
    });
    const field = find('/target');
    const input = view.getByTestId('input');
    const revision = field.revision(FieldNodeEventType.RequestRefresh);
    act(() => emit({ ...source, opaque, amount: '2' }));
    act(() => field.setValue(source));
    expect(field.value).toEqual(source);
    checkCell(
      'object emission / opaque ' + typeof opaque.inner,
      [
        field.revision(FieldNodeEventType.RequestRefresh) > revision,
        view.getByTestId('input') === input ? 'kept' : 'remounted',
      ],
      predict({
        live: true,
        touched: true,
        inReset: false,
        lastGiven: source,
        lastEmission: { reading: { ...source, opaque }, sourceHoldsIt: false },
        reading: field.value,
        kind: 'whole',
      }),
    );
    view.unmount();
  }
}

/** Check that a held draft follows its item until a write addresses that item. */
function checkArrayMembership() {
  for (const command of ['remove', 'insert'] as const) {
    const ref = createRef<FormHandle>();
    const hold = vi.fn();
    const Text = ({ defaultValue, onChange, path }: FieldInputProps) => (
      <input
        aria-label={path}
        defaultValue={String(defaultValue)}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    );
    const Parent = ({ ChildFields }: FieldInputProps) => (
      <>
        {ChildFields.map((Child) => (
          <Child key={Child.key} onChange={hold} />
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
    const list = ref.current?.node;
    const field = list?.find('/1');
    if (!isArrayNode(list) || !field) throw Error('Expected a live array item');
    const input = view.getByLabelText('/1');
    if (!(input instanceof HTMLInputElement))
      throw Error('Expected native input');
    input.focus();
    fireEvent.change(input, { target: { value: 'draft' } });
    expect(hold.mock.calls[0]?.[0]).toBe('draft');
    expect(field.value).toBe('old');
    expect(input.value).toBe('draft');
    expect(document.activeElement).toBe(input);

    const revision = field.revision(FieldNodeEventType.RequestRefresh);
    act(() => {
      if (command === 'remove') list.remove(0);
      else list.insert(0, 'inserted');
    });
    const path = command === 'remove' ? '/0' : '/2';
    expect(list.find(path)).toBe(field);
    const shown = view.getByLabelText(path);
    const facts = {
      live: true,
      inReset: false,
      lastGiven: 'old',
      lastEmission: { reading: 'draft', sourceHoldsIt: false },
      reading: field.value,
      kind: 'leaf' as const,
    };
    const moveLabel = command + ' / item with held draft';
    const moveRevision = field.revision(FieldNodeEventType.RequestRefresh);
    checkCell(
      moveLabel,
      [moveRevision > revision, shown === input ? 'kept' : 'remounted'],
      predict({ ...facts, touched: false }),
    );
    expect.soft(moveRevision, moveLabel).toBe(revision);
    expect.soft(shown, moveLabel).toHaveProperty('value', 'draft');
    expect.soft(document.activeElement, moveLabel).toBe(input);

    act(() => field.setValue('old'));
    const afterWrite = view.getByLabelText(path);
    const writeLabel = moveLabel + ' / addressed equal write';
    const writeRevision = field.revision(FieldNodeEventType.RequestRefresh);
    checkCell(
      writeLabel,
      [
        writeRevision > moveRevision,
        afterWrite === shown ? 'kept' : 'remounted',
      ],
      predict({ ...facts, touched: true }),
    );
    expect.soft(writeRevision, writeLabel).toBe(moveRevision + 1);
    expect.soft(afterWrite, writeLabel).toHaveProperty('value', 'old');
    view.unmount();
  }
}

/** Compare an equal reading across a delivered strategy change. */
function checkStrategyChange() {
  for (const kind of ['attached', 'controlled'] as const) {
    const ref = createRef<FormHandle>();
    const Input = ({ ChildFields, node }: FieldInputProps) => (
      <section data-testid="input">
        {node.strategy === 'branch' &&
          ChildFields.map((Child) => <Child key={Child.key} />)}
      </section>
    );
    const schema = {
      type: 'object',
      properties: { text: { type: 'string' } },
      allOf: [{ controls: { active: '@.close' }, options: { terminal: true } }],
      presentation: { controlled: kind === 'controlled' },
    } satisfies JSONSchema;
    const view = render(
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={{ text: 'abc' }}
        context={{ close: false }}
        validationMode={ValidationMode.None}
        fieldInputMap={{ '': Input }}
      />,
    );
    const field = ref.current?.node;
    if (!field) throw Error('Expected the strategy field');
    const input = view.getByTestId('input');
    const suppliedReading = field.value;
    expect(field.strategy).toBe('branch');
    const revision = field.revision(FieldNodeEventType.RequestRefresh);
    act(() => setContext(field, { close: true }));
    expect(field.strategy).toBe('terminal');
    expect(field.value).toEqual(suppliedReading);
    const [request] = predict({
      live: true,
      touched: true,
      inReset: false,
      lastGiven: suppliedReading,
      reading: field.value,
      kind,
    });
    expect
      .soft(
        [
          field.revision(FieldNodeEventType.RequestRefresh) > revision,
          view.getByTestId('input') === input ? 'kept' : 'remounted',
        ],
        'strategy change at equal reading / ' + kind,
      )
      .toEqual([request, 'remounted']);
    view.unmount();
  }
}
