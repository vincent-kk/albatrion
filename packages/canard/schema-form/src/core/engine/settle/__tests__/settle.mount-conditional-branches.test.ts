import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { PlainNode } from '../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { engineModes } from '../../__tests__/fixtures/engineModes';
import type { Validator } from '../../validation';
import {
  dispatchMount,
  dispatchResetForm,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../write';
import { settleFieldNodeMount } from '../entries';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** Fixed membership with scalar defaults and both constraint branches. */
const SCHEMA: BlueprintSchema = {
  type: 'object',
  properties: {
    kind: { type: 'string', default: 'a' },
    value: { type: 'string', default: 'x' },
  },
  if: { properties: { kind: { const: 'a' } } },
  then: { properties: { value: { minLength: 2 } } },
  else: { properties: { value: { maxLength: 3 } } },
};

/**
 * Mount a conditional form through the public dispatcher in one commit.
 * @param schema - Authored schema
 * @param validator - Validator that evaluates the `if` guards; `undefined` mounts without one
 * @returns The mounted root
 */
const mount = (
  schema: BlueprintSchema,
  validator: Validator | undefined,
): PlainNode => {
  const { root } = createTestTree(schema, createTestValidator());
  root.runtime.validator = validator;
  root.runtime.validationMode = 0;
  root.runtime.errorReporter = {
    hasConsumer: () => true,
    report: () => undefined,
  };
  dispatchMount(root, undefined, WriteOption.Overwrite, {
    deferValidation: true,
  });
  expect(root.runtime.commitNumber).toBe(1);
  return root;
};

/**
 * Read the published value and selected schema of every child, which the reference does not publish as schemas.
 * @param root - Mounted root
 * @returns Output and per-child schema facets
 */
const readBranches = (root: PlainNode) => ({
  outputValue: root.__outputValue__,
  children: (root.children ?? []).map((child) => [
    child.name,
    child.__schema__.schema,
  ]),
});

/** The reference's condition provider for `if` schemas. */
const switches = () => ({ conditionProvider: ajvConditionProvider() });

describe('conditional branches selected at the first mount', () => {
  it.each([
    [true, 'a', true],
    [true, 'b', false],
    [false, 'a', true],
    [false, 'b', true],
    [false, 'a', false],
  ] as const)(
    'T4 matches missing=%s kind=%s else=%s including synchronous listeners',
    (missing, kind, withElse) => {
      const fixture: BlueprintSchema = {
        ...SCHEMA,
        properties: {
          kind: { type: 'string', default: kind },
          value: { type: 'string', default: 'x' },
        },
        ...(withElse ? {} : { else: undefined }),
      };
      if (missing) pinPresentReadings(readBranches(mount(fixture, undefined)));
      else
        runOnStepReference(
          fixture,
          () => mount(fixture, createTestValidator()),
          {
            switches: switches(),
          },
        );
    },
  );

  it('T5 preserves first writes, schema events, identities and selected IDs across both flips', () => {
    runOnStepReference(
      SCHEMA,
      () => {
        const root = mount(SCHEMA, createTestValidator());
        const child = root.__childrenByName__!.value;
        const children = root.children;
        for (const kind of ['b', 'a', 'a']) {
          dispatchSetValue(
            root.__childrenByName__!.kind,
            kind,
            WriteOption.Overwrite,
          );
          expect(root.__childrenByName__!.value).toBe(child);
          expect(root.children).toBe(children);
          expect(child.__outputValue__).toBe('x');
          expect(child.__schema__.schema).toMatchObject(
            kind === 'a' ? { minLength: 2 } : { maxLength: 3 },
          );
        }
      },
      { switches: switches() },
    );
  });

  it('T4 preserves call-sensitive synchronous guards without a purity assumption', () => {
    let calls = 0;
    const root = mount(SCHEMA, {
      compile: () => () => null,
      compileGuard: () => () => ++calls % 3 === 0,
    });
    pinPresentReadings({ ...readBranches(root), calls });
  });

  it('T12 a reused root and listener-triggered input cannot reuse mount preparation', () => {
    runOnStepReference(
      SCHEMA,
      () => {
        const root = mount(SCHEMA, createTestValidator());
        let once = false;
        subscribeFieldNode(root, () => {
          if (once) return;
          once = true;
          dispatchSetValue(
            root.__childrenByName__!.kind,
            'a',
            WriteOption.Overwrite,
          );
        });
        dispatchSetValue(
          root.__childrenByName__!.kind,
          'b',
          WriteOption.Overwrite,
        );
        settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        dispatchResetForm(root, undefined, WriteOption.Overwrite, {
          deferValidation: true,
        });
      },
      { switches: switches() },
    );
  });

  it('T10 pins public mount route entry with a required value', () => {
    const fixture: BlueprintSchema = { ...SCHEMA, required: ['value'] };
    runOnStepReference(fixture, () => mount(fixture, createTestValidator()), {
      switches: switches(),
    });
  });

  it.each([
    ['on', 'table', 'skip', false],
    ['off', 'off', 'record', false],
    ['on', 'off', 'skip', false],
    ['on', 'verify', 'skip', false],
    ['on', 'table', 'shadow', false],
    ['on', 'table', 'skip', true],
  ] as const)(
    'T13 predicate=%s selection=%s wheel=%s derive=%s',
    (predicate, selection, wheel, derive) => {
      engineModes.setMode('gatePredicate', predicate);
      engineModes.setMode('gateSelection', selection);
      engineModes.setMode('gateWheel', wheel);
      engineModes.setMode('isDeriveShadowEnabled', derive);
      try {
        runOnStepReference(
          SCHEMA,
          () => {
            const root = mount(SCHEMA, createTestValidator());
            dispatchSetValue(
              root.__childrenByName__!.kind,
              'b',
              WriteOption.Overwrite,
            );
          },
          { switches: switches() },
        );
      } finally {
        engineModes.setMode('gatePredicate', 'on');
        engineModes.setMode('gateSelection', 'table');
        engineModes.setMode('gateWheel', 'skip');
        engineModes.setMode('isDeriveShadowEnabled', false);
      }
    },
  );

  it('T8 binds independent nested hosts and integer/escaped names in ordinary order', () => {
    const fixture: BlueprintSchema = {
      type: 'object',
      properties: {
        '2': SCHEMA,
        '1': SCHEMA,
        'a/b': SCHEMA,
        '~tail': { type: 'string' },
      },
    };
    runOnStepReference(
      fixture,
      () => {
        const root = mount(fixture, createTestValidator());
        expect(root.children?.map((child) => child.name)).toEqual([
          '1',
          '2',
          'a/b',
          '~tail',
        ]);
      },
      { switches: switches() },
    );
  });

  it.each<BlueprintSchema>([
    {
      type: 'object',
      properties: { group: SCHEMA },
      if: {},
      then: { properties: { group: SCHEMA } },
    },
    { type: 'array', items: SCHEMA, default: [{}] },
    { ...SCHEMA, oneOf: [{ properties: { other: { type: 'string' } } }] },
  ])('T8 unsupported hosts fall back without extra commits', (fixture) => {
    runOnStepReference(fixture, () => mount(fixture, createTestValidator()), {
      switches: switches(),
    });
  });
});
