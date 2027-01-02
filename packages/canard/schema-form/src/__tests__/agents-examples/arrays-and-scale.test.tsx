import { type FC, createRef } from 'react';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Ajv2020 from 'ajv/dist/2020';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { type ArrayNode, type FieldInputDefinition, type FieldInputProps, Form, type FormHandle, type JSONSchema, type ValidationIssue, type ValidatorFactory, isArrayNode, isTerminalNode } from '@/schema-form';
import { defineSchema, rowsDefinition, bulkSchema, MockIntersectionObserver, type IdleCallback, idleQueue } from './fixtures/arrays-and-scale.setup';

/** Draft 2020-12 adapter: tuples use `prefixItems`, which the default AJV draft does not know. */
const validator: ValidatorFactory = {
  compile(schema) {
    const validate = new Ajv2020({ allErrors: true, strict: false }).compile(
      schema,
    );
    return (value) =>
      validate(value)
        ? null
        : (validate.errors ?? []).map(
            (error): ValidationIssue => ({
              dataPath: error.instancePath,
              keyword: error.keyword,
              message: error.message,
              schemaPath: error.schemaPath,
            }),
          );
  },
  compileGuard(schema, pointer) {
    const ajv = new Ajv2020({ strict: false });
    ajv.addSchema(schema, 'urn:example:arrays-and-scale');
    const guard = ajv.getSchema(`urn:example:arrays-and-scale#${pointer}`);
    if (!guard) throw new Error('Example guard was not found');
    return (value) => guard(value) === true;
  },
};

/** Terminal array input: one text box edits the whole array at once.
 * @param props - FieldInput props supplied by Form.
 * @returns A single comma-separated input. */
function JoinedInput({ value, onChange }: FieldInputProps<string[]>) {
  return (
    <input
      aria-label="Joined"
      value={(value ?? []).join(',')}
      onChange={(event) => onChange(event.target.value.split(','))}
    />
  );
}

const joinedDefinition: FieldInputDefinition[] = [
  { test: { type: 'array' }, Component: JoinedInput },
];

// prettier-ignore
const terminalSchema: JSONSchema =
{ type: 'array', items: { type: 'string' }, options: { terminal: true } }
// one input owns the whole array — no per-item node tree or per-item state

// prettier-ignore
const tupleSchema = defineSchema(
{
  type: 'array',
  prefixItems: [
    { type: 'number', title: 'X' },
    { type: 'number', title: 'Y' },
  ],
  items: false,   // closes the tuple; omit or set a schema to allow a rest type
}
// finite literal prefixItems infer a tuple with optional positions
)

afterEach(cleanup);

it('a terminal array is edited by one input and has no item nodes', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={terminalSchema}
      defaultValue={['a', 'b']}
      fieldInputDefinitions={joinedDefinition}
    />,
  );
  const input = await screen.findByLabelText<HTMLInputElement>('Joined');
  expect(input.value).toBe('a,b');
  expect(isTerminalNode(ref.current!.findNode('')!)).toBe(true);
  expect(ref.current!.findNode('/0')).toBeNull();
  fireEvent.change(input, { target: { value: 'x,y,z' } });
  expect(ref.current!.getValue()).toEqual(['x', 'y', 'z']);
  expect(ref.current!.findNode('/2')).toBeNull();
});

it('the same array is a branch with item nodes when terminal is off', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: { type: 'string' },
        options: { terminal: false },
      }}
      defaultValue={['a', 'b']}
      fieldInputDefinitions={rowsDefinition}
    />,
  );
  expect(await screen.findAllByRole('textbox')).toHaveLength(2);
  expect(isTerminalNode(ref.current!.findNode('')!)).toBe(false);
  expect(ref.current!.findNode('/1')).not.toBeNull();
});

it('items false closes a prefixItems tuple for validation, and push is never refused', async () => {
  const ref = createRef<FormHandle<typeof tupleSchema>>();
  render(
    <Form
      ref={ref}
      jsonSchema={tupleSchema}
      defaultValue={[1, 2]}
      validatorFactory={validator}
      fieldInputDefinitions={rowsDefinition}
    />,
  );
  expect(await screen.findAllByRole('spinbutton')).toHaveLength(2);
  const node = ref.current!.node as ArrayNode;
  expect(isArrayNode(node)).toBe(true);
  expect(await ref.current!.validate()).toEqual([]);

  act(() => {
    expect(node.push(3)).toBe(3);
  });
  expect(ref.current!.getValue()).toEqual([1, 2, 3]);
  const issues = await ref.current!.validate();
  expect(issues.length).toBeGreaterThan(0);
  expect(issues.map((issue) => issue.keyword)).toContain('items');
});

it('uses a fixed removal count and batch getters observe the applied array', () => {
  const formRef = createRef<FormHandle<typeof bulkSchema>>();
  render(
    <Form
      ref={formRef}
      jsonSchema={bulkSchema}
      defaultValue={{ items: [{ id: 1 }, { id: 2 }, { id: 3 }] }}
      fieldInputDefinitions={rowsDefinition}
    />,
  );
  const arrayNode = formRef.current!.findNode('/items') as ArrayNode;
  const committedValue = arrayNode.value;
  const committedChildren = arrayNode.children;
  const listener = vi.fn();
  const unsubscribe = arrayNode.subscribe(listener);

  act(() => {
    arrayNode.batch(() => {
      // prettier-ignore
      {
const removeCount = Math.max(0, arrayNode.children!.length - 1);
arrayNode.batch(() => {
  for (let remaining = removeCount; remaining > 0; remaining--) arrayNode.pop();
});
      }
      expect(arrayNode.value).toEqual([committedValue?.[0]]);
      expect(arrayNode.children?.[0]).toBe(committedChildren?.[0]);
      expect(arrayNode.children).toHaveLength(1);
      expect(listener).not.toHaveBeenCalled();
    });
  });

  expect(arrayNode.value).toEqual([{ id: 1 }]);
  expect(arrayNode.children).toHaveLength(1);
  expect(formRef.current!.getValue()).toEqual({ items: [{ id: 1 }] });
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
});

it('a listener that writes again starts another delivery, so one setValue no longer notifies once', async () => {
  const formRef = createRef<FormHandle<typeof bulkSchema>>();
  render(
    <Form
      ref={formRef}
      jsonSchema={bulkSchema}
      fieldInputDefinitions={rowsDefinition}
    />,
  );
  await act(async () => {});
  const arrayNode = formRef.current!.findNode('/items') as ArrayNode;

  let deliveries = 0;
  let wroteAgain = false;
  arrayNode.subscribe(() => {
    deliveries++;
    if (wroteAgain) return;
    wroteAgain = true;
    arrayNode.push({ id: -1 });
  });
  act(() => {
    formRef.current!.setValue({ items: [{ id: 1 }, { id: 2 }] });
  });
  expect(deliveries).toBe(2);
  expect(arrayNode.value).toHaveLength(3);
});

const ArrayInput: FC<FieldInputProps<any[]>> = ({ node, ChildFields }) => (
  <div>
    <button onClick={() => (node as ArrayNode).push()}>Add</button>
    {ChildFields.map((Child, index) => (
      <div key={index}>
        <Child />
        <button onClick={() => (node as ArrayNode).remove(index)}>Remove</button>
      </div>
    ))}
  </div>
);

it('a registered array input renders items through ChildFields with push and remove', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'string' } }}
      defaultValue={['a', 'b']}
      fieldInputDefinitions={[
        { test: { type: 'array' }, Component: ArrayInput },
      ]}
    />,
  );
  expect(await screen.findAllByRole('textbox')).toHaveLength(2);
  fireEvent.click(screen.getByText('Add'));
  expect(await screen.findAllByRole('textbox')).toHaveLength(3);
  expect(ref.current!.getValue()).toHaveLength(3);
  fireEvent.click(screen.getAllByText('Remove')[0]);
  expect(await screen.findAllByRole('textbox')).toHaveLength(2);
  expect(ref.current!.getValue()).toEqual(['b', undefined]);
});

it('the same input registered as presentation.FieldInput makes the array terminal with empty ChildFields', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: { type: 'string' },
        presentation: { FieldInput: ArrayInput },
      }}
      defaultValue={['a', 'b']}
    />,
  );
  expect(await screen.findByText('Add')).toBeTruthy();
  expect(isTerminalNode(ref.current!.findNode('')!)).toBe(true);
  expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  expect(screen.queryAllByText('Remove')).toHaveLength(0);
});

it('options.terminal false keeps a presentation.FieldInput array a branch with ChildFields', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: { type: 'string' },
        options: { terminal: false },
        presentation: { FieldInput: ArrayInput },
      }}
      defaultValue={['a', 'b']}
    />,
  );
  expect(await screen.findAllByRole('textbox')).toHaveLength(2);
  expect(isTerminalNode(ref.current!.findNode('')!)).toBe(false);
  expect(screen.getAllByText('Remove')).toHaveLength(2);
});

it('switches a gated container on its existing node handle', () => {
  const strategySchema = {
    type: 'object',
    properties: {
      oneInput: { type: 'boolean' },
      details: {
        type: 'object',
        properties: { quantity: { type: 'number' } },
      },
    },
    allOf: [
      {
        controls: { active: './oneInput' },
        properties: { details: { options: { terminal: true } } },
      },
    ],
  } satisfies JSONSchema;
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={strategySchema}
      defaultValue={{ oneInput: false, details: { quantity: 2 } }}
    />,
  );
  const node = ref.current!.findNode('/details')!;
  expect(node.strategy).toBe('branch');
  expect(ref.current!.findNode('/details/quantity')?.value).toBe(2);
  act(() => ref.current!.findNode('/oneInput')!.setValue(true));
  expect(ref.current!.findNode('/details')).toBe(node);
  expect(node.strategy).toBe('terminal');
  expect(ref.current!.findNode('/details/quantity')).toBeNull();
  expect(node.value).toEqual({ quantity: 2 });
  act(() => ref.current!.findNode('/oneInput')!.setValue(false));
  expect(ref.current!.findNode('/details')).toBe(node);
  expect(node.strategy).toBe('branch');
  expect(ref.current!.findNode('/details/quantity')?.value).toBe(2);
});

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  idleQueue.length = 0;
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  vi.stubGlobal('requestIdleCallback', (callback: IdleCallback) => {
    idleQueue.push(callback);
    return idleQueue.length;
  });
  vi.stubGlobal('cancelIdleCallback', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});
