import { describe, expect, it } from 'vitest';

import type { FormScenario } from '@aileron/schema-form-scenarios';

import { runScenario } from '@/schema-form/core/__tests__/scenarios/utils/runScenario';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../../../__tests__/step-reference/step';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../processes/translate';

// filid:contract scenario-runner-union-entry
describe('union.entry-two-step', () => {
  it('WRITE-098 interprets original 0 under the final flag list after either prior kind', async () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        a: { type: ['string', 'boolean'] },
      },
      allOf: [
        {
          controls: { active: './kind === "flag"' },
          properties: {
            a: { type: 'boolean' },
          },
        },
        {
          controls: { active: './kind === "text"' },
          properties: {
            a: { type: 'string' },
          },
        },
      ],
    };
    const scenario: FormScenario = {
      name: 'WRITE-098 union.entry-two-step',
      schema,
      steps: [
        {
          action: 'setValue',
          path: '',
          value: { kind: 'text', a: 'old' },
          expect: { outputValue: { kind: 'text', a: 'old' } },
        },
        {
          action: 'setValue',
          path: '',
          value: { kind: 'flag', a: 0 },
          expect: { outputValue: { kind: 'flag', a: false } },
        },
      ],
    };
    const { root } = createTestTree(schema);
    const result = await runScenario(scenario, {
      execute: (step) => {
        if (step.action === 'setValue')
          writeFieldNode(
            root,
            step.value,
            FieldNodeWriteKind.CallerReplace,
            WriteOption.Overwrite,
          );
      },
      assert: (expected) => {
        if (root.__childrenByName__?.kind?.source === 'flag') {
          expect(root.__childrenByName__?.a?.__schema__.schema).toMatchObject({
            type: ['boolean'],
          });
          expect(root.__childrenByName__?.a?.source).toBe(0);
          expect(root.runtime.misfitPaths.has('/a')).toBe(false);
        }
        expect(root.__outputValue__).toEqual(expected.outputValue);
      },
    });
    expect(result.executedSteps).toBe(2);
    const loaded = createTestTree(schema).root;
    loadFieldNodeAtMount(loaded, { kind: 'flag', a: 0 }, WriteOption.Overwrite);
    expect(loaded.__childrenByName__?.a?.source).toBe(0);
  });

  it('WRITE-099 interprets 0 as false when the type selectors read the caller source', async () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
      },
      allOf: [
        {
          controls: { active: './a === 0' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== 0' },
          properties: { a: { type: 'string' } },
        },
      ],
    };
    const scenario: FormScenario = {
      name: 'WRITE-099 numeric source selects boolean',
      schema,
      steps: [
        {
          action: 'setValue',
          path: '',
          value: { a: 0 },
          expect: { outputValue: { a: false } },
        },
      ],
    };
    const { root } = createTestTree(schema);
    const result = await runScenario(scenario, {
      execute: (step) => {
        if (step.action === 'setValue')
          writeFieldNode(
            root,
            step.value,
            FieldNodeWriteKind.CallerReplace,
            WriteOption.Overwrite,
          );
      },
      assert: (expected) => {
        expect(root.__outputValue__).toEqual(expected.outputValue);
        expect(root.__childrenByName__?.a?.__schema__.schema).toMatchObject({
          type: ['boolean'],
        });
        expect(root.__childrenByName__?.a?.source).toBe(0);
        expect(root.runtime.misfitPaths.has('/a')).toBe(false);
      },
    });
    expect(result.executedSteps).toBe(1);
  });

  it('WRITE-099 interprets 0 as text when the type selectors read the caller source', async () => {
    const schema = {
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
      },
      allOf: [
        {
          controls: { active: './a === "0"' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== "0"' },
          properties: { a: { type: 'string' } },
        },
      ],
    } as const;
    const scenario: FormScenario = {
      name: 'WRITE-099 numeric source selects text',
      schema,
      steps: [
        {
          action: 'setValue',
          path: '',
          value: { a: 0 },
          expect: { outputValue: { a: '0' } },
        },
      ],
    };
    const { root } = createTestTree(schema);
    const result = await runScenario(scenario, {
      execute: (step) => {
        if (step.action === 'setValue')
          expect(() =>
            writeFieldNode(
              root,
              step.value,
              FieldNodeWriteKind.CallerReplace,
              WriteOption.Overwrite,
            ),
          ).not.toThrow();
      },
      assert: (expected) => {
        const reference = step(schema, undefined, {
          path: '',
          value: { a: 0 },
        });
        expect(root.__outputValue__).toEqual(expected.outputValue);
        expect(root.__outputValue__).toEqual(
          reference.readings.get('')?.output,
        );
        expect(root.__childrenByName__?.a?.source).toBe(0);
        expect(root.runtime.misfitPaths.has('/a')).toBe(false);
        expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
      },
    });
    expect(result.executedSteps).toBe(1);
  });
});
