import { type FC, type ReactElement, createRef } from 'react';

import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { JSONSchema } from '@/schema-form';
import {
  type FieldInputDefinition,
  type FieldInputProps,
  Form,
  type FormHandle,
  FormProvider,
} from '@/schema-form';

import { settleValidation } from '../helpers/settleValidation';
import { renderForm } from '../renderForm';

/**
 * Feature coverage: `$ref` resolution, the Form `context` prop, and the
 * `FormProvider` (ExternalFormContextProvider) supplying definitions/context to
 * a nested `Form`. Schemas mirror stories 16 (RefSchemaUsecase), 34
 * (ContextNode), and 14 (ExternalProvider).
 *
 * Contract pinned here:
 *   - A `$ref` (to `$defs` or to a sibling subschema) resolves so the referenced
 *     subschema's fields RENDER (`[data-path]` / `id={path}`) and carry value.
 *   - The Form `context` prop reaches a FieldInput (`props.context`) and drives
 *     `controls.active` / `controls.readOnly` expressions that use `@`.
 *   - `FormProvider.fieldInputDefinitions` are consumed by a nested Form, and
 *     `FormProvider.context` reaches the form (Form-level context overriding it
 *     key-by-key per WorkspaceContextProvider's `{...external, ...form}` merge).
 *
 * Every test asserts BOTH the rendered DOM and the node tree.
 */

// ---------------------------------------------------------------------------
// $ref schemas (mirrored from stories/16.RefSchemaUsecase)
// ---------------------------------------------------------------------------

const simpleRefSchema = {
  type: 'object',
  $defs: { Name: { type: 'string', minLength: 1 } },
  properties: { name: { $ref: '#/$defs/Name' } },
  required: ['name'],
} satisfies JSONSchema;

const nestedRefSchema = {
  type: 'object',
  $defs: {
    Person: {
      type: 'object',
      $defs: { Name: { type: 'string', minLength: 1 } },
      properties: {
        firstName: { $ref: '#/$defs/Person/$defs/Name' },
        lastName: { $ref: '#/$defs/Person/$defs/Name' },
      },
    },
  },
  properties: { person: { $ref: '#/$defs/Person' } },
} satisfies JSONSchema;

const directSubSchemaRef = {
  type: 'object',
  properties: {
    user: {
      type: 'object',
      properties: {
        profile: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            email: { type: 'string' },
          },
          required: ['name'],
        },
      },
    },
    userProfile: { $ref: '#/properties/user/properties/profile' },
  },
} satisfies JSONSchema;

const recursiveRefSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    children: { type: 'array', items: { $ref: '#' } },
  },
  required: ['id'],
} satisfies JSONSchema;

// ---------------------------------------------------------------------------
// context-driven schemas (mirrored from stories/34.ContextNode)
// ---------------------------------------------------------------------------

const contextActiveSchema = {
  type: 'object',
  properties: {
    publicField: { type: 'string' },
    adminField: {
      type: 'string',
      controls: { active: '@.userRole === "admin"' },
    },
  },
} satisfies JSONSchema;

const contextReadOnlySchema = {
  type: 'object',
  properties: {
    bio: { type: 'string', controls: { readOnly: '@.mode === "view"' } },
  },
} satisfies JSONSchema;

const contextProbeSchema = {
  type: 'object',
  properties: { greeting: { type: 'string' } },
} satisfies JSONSchema;

/** Custom input that surfaces `props.context` and `props.readOnly` to the DOM. */
const ContextProbe: FC<FieldInputProps<any>> = (props) => (
  <input
    id={props.path}
    data-context={JSON.stringify(props.context ?? null)}
    data-readonly={String(!!props.readOnly)}
    defaultValue={props.value?.toString() ?? ''}
    onChange={(event) => props.onChange?.(event.target.value)}
  />
);

const probeDefs: FieldInputDefinition[] = [
  { test: { type: 'string' }, Component: ContextProbe },
];

// ---------------------------------------------------------------------------
// Manual FormProvider render helper (renderForm cannot wrap a provider).
// Exposes both layers via the Form ref + container queries.
// ---------------------------------------------------------------------------

interface ProviderHarness {
  handle: FormHandle;
  exists: (path: string) => boolean;
  value: (path: string) => string;
  field: (path: string) => HTMLInputElement | null;
  query: (selector: string) => HTMLElement | null;
  getValue: () => any;
  node: (path: string) => ReturnType<FormHandle['findNode']>;
}

const renderWithProvider = async (
  providerProps: React.ComponentProps<typeof FormProvider>,
  jsonSchema: JSONSchema,
  formProps: Partial<React.ComponentProps<typeof Form>> = {},
): Promise<ProviderHarness> => {
  const ref = createRef<FormHandle>();
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <FormProvider {...providerProps}>
        <Form ref={ref as any} jsonSchema={jsonSchema as any} {...formProps} />
      </FormProvider>,
    );
  });
  await act(async () => {
    await settleValidation(() => ref.current?.node);
  });
  const container = utils.container;
  return {
    handle: ref.current as FormHandle,
    exists: (path) => container.querySelector(`[data-path="${path}"]`) !== null,
    value: (path) =>
      (
        container.querySelector(
          `input:is([id="${path}"], [id$=":${path}~input"])`,
        ) as HTMLInputElement | null
      )?.value ?? '',
    field: (path) =>
      container.querySelector(
        `input:is([id="${path}"], [id$=":${path}~input"])`,
      ) as HTMLInputElement | null,
    query: (selector) => container.querySelector(selector),
    getValue: () => ref.current?.getValue(),
    node: (path) => ref.current?.findNode(path) ?? null,
  };
};

// ===========================================================================

/**
 * Renders an element, drains the mount cascade, and can re-render it with different
 * props. `renderForm` and `renderWithProvider` both own the tree they mount, so a test
 * that changes a Form- or provider-level prop between renders needs its own root.
 */
const renderSwappable = async (
  element: ReactElement,
  current: () => FormHandle['node'] | undefined,
) => {
  let utils!: ReturnType<typeof render>;
  const drain = async () => {
    await act(async () => {
      await settleValidation(current);
    });
  };
  await act(async () => {
    utils = render(element);
  });
  await drain();
  return {
    /** Parses the `data-context` the ContextProbe rendered for `path`. */
    contextOf: (path: string) =>
      JSON.parse(
        (
          utils.container.querySelector(
            `input:is([id="${path}"], [id$=":${path}~input"])`,
          ) as HTMLElement | null
        )?.getAttribute('data-context') ?? 'null',
      ),
    swap: async (next: ReactElement) => {
      await act(async () => {
        utils.rerender(next);
      });
      await drain();
    },
  };
};

describe('$ref resolution renders the referenced subschema fields', () => {
  it('renders a $defs string ref as a terminal input carrying its value', async () => {
    const form = await renderForm(simpleRefSchema, {
      defaultValue: { name: 'Alice' },
    });

    // DOM: the ref resolved to a real string input at /name.
    expect(form.exists('/name')).toBe(true);
    expect(form.value('/name')).toBe('Alice');
    // Tree agrees and the resolved node is a string node (minLength preserved).
    expect(form.node('/name')?.value).toBe('Alice');
    expect(form.getValue()?.name).toBe('Alice');
    expect(form.caughtErrors()).toEqual([]);
  });

  it('resolves two refs pointing at the same nested $defs into independent fields', async () => {
    const form = await renderForm(nestedRefSchema, {
      defaultValue: { person: { firstName: 'Ada', lastName: 'Byron' } },
    });

    // DOM: both ref-resolved leaves render under the ref-resolved object.
    expect(form.exists('/person')).toBe(true);
    expect(form.exists('/person/firstName')).toBe(true);
    expect(form.exists('/person/lastName')).toBe(true);
    expect(form.value('/person/firstName')).toBe('Ada');
    expect(form.value('/person/lastName')).toBe('Byron');
    // Tree: the two leaves are distinct nodes with their own values.
    expect(form.node('/person/firstName')?.value).toBe('Ada');
    expect(form.node('/person/lastName')?.value).toBe('Byron');
    expect(form.getValue()?.person).toEqual({
      firstName: 'Ada',
      lastName: 'Byron',
    });
  });

  it('resolves a sibling-subschema $ref (#/properties/...) into nested fields', async () => {
    const form = await renderForm(directSubSchemaRef, {
      defaultValue: { userProfile: { name: 'Grace', email: 'g@h.io' } },
    });

    // DOM: the referenced { name, email } object renders under /userProfile.
    expect(form.exists('/userProfile')).toBe(true);
    expect(form.exists('/userProfile/name')).toBe(true);
    expect(form.exists('/userProfile/email')).toBe(true);
    expect(form.value('/userProfile/name')).toBe('Grace');
    expect(form.value('/userProfile/email')).toBe('g@h.io');
    // Tree agrees.
    expect(form.node('/userProfile/name')?.value).toBe('Grace');
    expect(form.getValue()?.userProfile?.email).toBe('g@h.io');
  });

  it('grows a self-recursive ($ref: "#") array item with the referenced fields', async () => {
    const form = await renderForm(recursiveRefSchema, {
      defaultValue: { id: 'root', children: [] },
    });

    // Baseline: no items yet (empty array carries no rendered item rows).
    expect(form.exists('/children/0')).toBe(false);
    expect(form.getValue()?.children ?? []).toEqual([]);

    await form.addItem('/children');

    // DOM: the new item resolves the recursive schema -> its own id + children.
    expect(form.exists('/children/0')).toBe(true);
    expect(form.exists('/children/0/id')).toBe(true);
    expect(form.exists('/children/0/children')).toBe(true);
    // Tree: length grew by exactly one and the nested node exists.
    expect(form.getValue()?.children).toHaveLength(1);
    expect(form.node('/children/0/id')).not.toBeNull();
    expect(form.caughtErrors()).toEqual([]);
  });
});

describe('context passed via Form context prop reaches FieldInput', () => {
  it('delivers the exact context object to props.context of the input', async () => {
    const form = await renderForm(contextProbeSchema, {
      context: { greeting: 'hello', count: 3 },
      fieldInputDefinitions: probeDefs,
      defaultValue: { greeting: 'hi' },
    });

    // DOM: the custom input received props.context verbatim.
    const contextText = form.field('/greeting')?.getAttribute('data-context');
    expect(JSON.parse(contextText ?? 'null')).toEqual({
      greeting: 'hello',
      count: 3,
    });
    expect(form.value('/greeting')).toBe('hi');
    // Tree agrees on the underlying value.
    expect(form.node('/greeting')?.value).toBe('hi');
  });

  it('clears props.context when the Form context prop is emptied', async () => {
    // `WorkspaceContextProvider` stabilizes the prop through `useSnapshot`, so emptying
    // it is the non-empty -> empty transition that snapshot comparison must not skip.
    const ref = createRef<FormHandle>();
    const mount = (context: object) => (
      <Form
        ref={ref}
        jsonSchema={contextProbeSchema as any}
        fieldInputDefinitions={probeDefs}
        context={context}
      />
    );
    const view = await renderSwappable(
      mount({ greeting: 'hello', count: 3 }),
      () => ref.current?.node,
    );
    expect(view.contextOf('/greeting')).toEqual({
      greeting: 'hello',
      count: 3,
    });

    await view.swap(mount({}));
    expect(view.contextOf('/greeting')).toEqual({});
  });

  it('hides a context-gated `controls.active` field when the context disables it', async () => {
    const form = await renderForm(contextActiveSchema, {
      context: { userRole: 'user' },
      defaultValue: { publicField: 'p', adminField: 'secret' },
    });

    // DOM: adminField absent because @.userRole !== "admin".
    expect(form.exists('/publicField')).toBe(true);
    expect(form.exists('/adminField')).toBe(false);
    // Tree: inactive child key is stripped from the parent value.
    const value = form.getValue();
    expect('adminField' in (value ?? {})).toBe(false);
    expect(value?.adminField).toBeUndefined();
  });

  it('shows the context-gated `controls.active` field when the context enables it', async () => {
    const form = await renderForm(contextActiveSchema, {
      context: { userRole: 'admin' },
      defaultValue: { publicField: 'p', adminField: 'secret' },
    });

    // DOM: adminField present because @.userRole === "admin".
    expect(form.exists('/adminField')).toBe(true);
    expect(form.value('/adminField')).toBe('secret');
    // Tree agrees, key present in the value.
    expect(form.node('/adminField')?.value).toBe('secret');
    expect(form.getValue()?.adminField).toBe('secret');
  });

  it('drives controls.readOnly from context both ways (@.mode)', async () => {
    const viewForm = await renderForm(contextReadOnlySchema, {
      context: { mode: 'view' },
      fieldInputDefinitions: probeDefs,
      defaultValue: { bio: 'text' },
    });
    // DOM: readOnly true reaches the input; tree node marked readOnly.
    expect(viewForm.field('/bio')?.getAttribute('data-readonly')).toBe('true');
    expect(viewForm.node('/bio')?.value).toBe('text');

    const editForm = await renderForm(contextReadOnlySchema, {
      context: { mode: 'edit' },
      fieldInputDefinitions: probeDefs,
      defaultValue: { bio: 'text' },
    });
    // DOM: same schema, opposite context -> editable input.
    expect(editForm.field('/bio')?.getAttribute('data-readonly')).toBe('false');
    expect(editForm.node('/bio')?.value).toBe('text');
  });
});

describe('FormProvider supplies definitions/context to a nested Form', () => {
  const externalInputSchema = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      number: {
        type: 'number',
        presentation: { inputType: 'external-input1' },
      },
    },
  } satisfies JSONSchema;

  it('renders a field via a FormProvider-supplied fieldInputDefinition', async () => {
    const Ext1: FC<FieldInputProps<any>> = () => (
      <div data-testid="ext1">external input 1</div>
    );
    const form = await renderWithProvider(
      {
        fieldInputDefinitions: [
          { test: { inputType: 'external-input1' }, Component: Ext1 },
        ],
      },
      externalInputSchema,
      { defaultValue: { name: 'ron', number: 10 } },
    );

    // DOM: the provider definition matched /number and rendered its component.
    expect(form.query('[data-testid="ext1"]')).not.toBeNull();
    expect(form.exists('/number')).toBe(true);
    expect(form.value('/name')).toBe('ron');
    // Tree: the value carried by the provider-rendered field is intact.
    expect(form.getValue()?.number).toBe(10);
    expect(form.node('/number')?.value).toBe(10);
  });

  it('reaches controls expressions through FormProvider.context alone', async () => {
    const form = await renderWithProvider(
      { context: { userRole: 'admin' } },
      contextActiveSchema,
      { defaultValue: { publicField: 'p', adminField: 'secret' } },
    );

    // DOM: provider context (no Form-level context) enables the controls.active field.
    expect(form.exists('/adminField')).toBe(true);
    expect(form.value('/adminField')).toBe('secret');
    // Tree agrees.
    expect(form.node('/adminField')?.value).toBe('secret');
    expect(form.getValue()?.adminField).toBe('secret');
  });

  it('merges provider + Form context, Form-level keys overriding by key', async () => {
    const form = await renderWithProvider(
      { context: { userRole: 'admin', tier: 'gold' } },
      contextProbeSchema,
      {
        context: { userRole: 'user' },
        fieldInputDefinitions: probeDefs,
        defaultValue: { greeting: 'merged' },
      },
    );

    // DOM: the input sees {...provider, ...form} -> userRole overridden, tier kept.
    const contextText = form.field('/greeting')?.getAttribute('data-context');
    expect(JSON.parse(contextText ?? 'null')).toEqual({
      userRole: 'user',
      tier: 'gold',
    });
    expect(form.value('/greeting')).toBe('merged');
    // Tree agrees on the value.
    expect(form.node('/greeting')?.value).toBe('merged');
  });

  it('clears the merged context when FormProvider context is emptied', async () => {
    // `ExternalFormContextProvider` stabilizes its own context through `useSnapshot`
    // too, so the base half of the `{...external, ...form}` merge has the same
    // non-empty -> empty transition to honour.
    const ref = createRef<FormHandle>();
    const mount = (context: object) => (
      <FormProvider context={context}>
        <Form
          ref={ref}
          jsonSchema={contextProbeSchema as any}
          fieldInputDefinitions={probeDefs}
        />
      </FormProvider>
    );
    const view = await renderSwappable(
      mount({ userRole: 'admin', tier: 'gold' }),
      () => ref.current?.node,
    );
    expect(view.contextOf('/greeting')).toEqual({
      userRole: 'admin',
      tier: 'gold',
    });

    await view.swap(mount({}));
    expect(view.contextOf('/greeting')).toEqual({});
  });
});
