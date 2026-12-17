import { expect, it, vi } from 'vitest';

import { FormWarningCode } from '../../../../../errors';
import { blueprint } from '../blueprint';

/** Authored votes for switchable and always-branch objects. */
const branchCapableForms = [
  {
    kind: 'switchable',
    options: { terminal: true },
    allOf: [{ controls: { active: '/v' }, options: { terminal: false } }],
  },
  {
    kind: 'branch',
    options: { terminal: false },
    allOf: [{ options: { terminal: true } }],
  },
];

it.each([false, true])(
  'diagnoses opposing explicit terminal statements with base=%s',
  (terminal) => {
    const collect = vi.fn();
    const schema = {
      type: 'object',
      properties: { x: { type: 'number' } },
      readOnly: true,
      options: { terminal },
      allOf: [{ options: { terminal: !terminal } }],
    };
    blueprint(schema, { collect });
    const lock = expect.objectContaining({
      code: FormWarningCode.LockOnNonTerminalObject,
    });
    const withTarget = {
      ...schema,
      controls: { fields: [{ targets: ['x'], controls: {} }] },
    };
    expect(collect).toHaveBeenCalledWith(lock);
    expect(() => blueprint(withTarget)).not.toThrow();
  },
);

it('warns about a lock and accepts a field target on an object with a gated terminal veto', () => {
  const collect = vi.fn();
  const p = {
    type: 'object',
    readOnly: true,
    options: { terminal: true },
    properties: { x: { type: 'number' } },
    allOf: [{ controls: { active: '/v' }, options: { terminal: false } }],
  };
  const schema = {
    type: 'object',
    properties: { v: { type: 'boolean' }, p },
  };
  blueprint(schema, { collect });
  expect(collect).toHaveBeenCalledWith(
    expect.objectContaining({
      code: FormWarningCode.LockOnNonTerminalObject,
    }),
  );
  expect(() =>
    blueprint({
      ...schema,
      properties: {
        ...schema.properties,
        p: { ...p, controls: { fields: [{ targets: ['x'], controls: {} }] } },
      },
    }),
  ).not.toThrow();
});

it.each(branchCapableForms)(
  'omits the opaque subtree warning for a $kind object without built children',
  ({ kind, options, allOf }) => {
    const collect = vi.fn();
    const result = blueprint(
      {
        type: 'object',
        properties: {
          v: { type: 'boolean' },
          p: {
            type: 'object',
            options,
            allOf,
            additionalProperties: {
              type: 'number',
              controls: { active: '@.enabled' },
            },
          },
        },
      },
      { collect },
    );
    const host = result.root.childEntries.find(
      ({ name }) => name === 'p',
    )?.node;
    expect(host).toMatchObject({
      strategyCapability: { kind },
      childEntries: [],
    });
    expect(collect).not.toHaveBeenCalledWith(
      expect.objectContaining({
        code: FormWarningCode.TerminalSubtreeKeyIgnoredForForm,
        schemaPath: '#/properties/p',
      }),
    );
  },
);

it.each(branchCapableForms)(
  'reports unreachable discriminator branches on a $kind object',
  ({ kind, options, allOf }) => {
    const collect = vi.fn();
    const result = blueprint(
      {
        type: 'object',
        properties: {
          v: { type: 'boolean' },
          p: {
            type: 'object',
            options,
            allOf,
            controls: { discriminator: 'tag' },
            properties: { tag: { type: 'string' } },
            oneOf: [
              { properties: { tag: { const: 'a' } } },
              { properties: { tag: { const: 4 } } },
              { properties: { tag: { const: 'a', enum: ['b'] } } },
            ],
          },
        },
      },
      { collect },
    );
    const host = result.root.childEntries.find(
      ({ name }) => name === 'p',
    )?.node;
    expect(host?.strategyCapability.kind).toBe(kind);
    expect(collect).toHaveBeenCalledWith(
      expect.objectContaining({
        code: FormWarningCode.DiscriminatorBranchUnreachable,
        schemaPath: '#/properties/p/oneOf/1',
        details: { propertyName: 'tag', reason: 'kind' },
      }),
    );
    expect(collect).toHaveBeenCalledWith(
      expect.objectContaining({
        code: FormWarningCode.DiscriminatorBranchUnreachable,
        schemaPath: '#/properties/p/oneOf/2',
        details: { propertyName: 'tag', reason: 'empty' },
      }),
    );
  },
);

it.each([
  { name: 'another terminal vote', entry: { options: { terminal: true } } },
  {
    name: 'a gated terminal vote',
    entry: { controls: { active: '/v' }, options: { terminal: true } },
  },
  { name: 'a title only', entry: { title: 't' } },
])('ignores child controls under a terminal object with $name', ({ entry }) => {
  const collect = vi.fn();
  const result = blueprint(
    {
      type: 'object',
      properties: {
        v: { type: 'boolean' },
        p: {
          type: 'object',
          options: { terminal: true },
          properties: {
            x: { type: 'number', controls: { active: '../y' } },
            y: { type: 'boolean' },
          },
          allOf: [entry],
        },
      },
    },
    { collect },
  );
  const host = result.root.childEntries.find(({ name }) => name === 'p')?.node;
  expect(host).toMatchObject({
    strategyCapability: { kind: 'terminal' },
    childEntries: [],
  });
  expect(collect).toHaveBeenCalledWith(
    expect.objectContaining({
      code: FormWarningCode.TerminalSubtreeKeyIgnoredForForm,
      schemaPath: '#/properties/p',
    }),
  );
});
