import { expect } from 'vitest';

import type {
  FormScenario,
  FormScenarioStep,
  ScenarioAdapter,
  ScenarioExpectation,
} from '@aileron/schema-form-scenarios';

import {
  type TestFieldNode,
  type TestPublicFieldNode,
  isTestFieldNode,
} from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/record';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '@/schema-form/core/engine/settle';
import { ValidationMode } from '@/schema-form/core/engine/types/state';
import { SetValueOption } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { assertCoreScenarioExpectation } from './assertCoreScenarioExpectation';
import { executeCoreScenarioStep } from './executeCoreScenarioStep';

/** Execute batches through the public node boundary while reusing existing actions. */
const executeStep = (
  root: TestPublicFieldNode,
  scenario: FormScenario,
  step: FormScenarioStep,
): void => {
  if (step.action === 'batch') {
    root.batch(() => {
      for (const nested of step.steps) executeStep(root, scenario, nested);
    });
    return;
  }
  executeCoreScenarioStep(root, scenario, step);
};

/** Record only value deliveries; error deliveries belong to validation assertions. */
const subscribeValueTree = (node: FieldNode, order: string[]): void => {
  node.subscribe((event) => {
    if (event.type & FieldNodeEventType.UpdateValue) order.push(node.path);
  });
  for (const child of node.children ?? []) subscribeValueTree(child, order);
};

/**
 * Bind pure notification or validation data to the real core node tree.
 * @param scenario - Shared schema and steps
 * @param family - Selects automatic-request counting or explicit verdict checks
 * @returns Step-local observations through the shared adapter interface
 */
export function createObservedCoreScenarioAdapter(
  scenario: FormScenario,
  family: 'notify' | 'validation',
): ScenarioAdapter {
  const delivered: string[] = [];
  const reported: string[] = [];
  let onChangeCount = 0;
  let validationRequestStamp = 0;
  const { root, runtime } = makeFieldNodeTree(
    scenario.schema as BlueprintSchema,
    {
      snapshot: scenario.initialValue,
      errorReporter: {
        hasConsumer: () => true,
        report: (record) => {
          reported.push(record.code);
        },
      },
    },
  );
  if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
  const record: TestFieldNode = root;
  loadFieldNodeAtMount(record, scenario.initialValue, SetValueOption.Overwrite);
  subscribeValueTree(root, delivered);
  Reflect.set(runtime, 'onChange', () => {
    onChangeCount += 1;
  });
  Reflect.set(
    runtime,
    'validationMode',
    family === 'notify' ? ValidationMode.OnChange : ValidationMode.OnRequest,
  );

  return {
    execute: (step) => {
      delivered.length = 0;
      reported.length = 0;
      onChangeCount = 0;
      validationRequestStamp = Reflect.get(runtime, 'validationStamp') ?? 0;
      executeStep(root, scenario, step);
    },
    settle:
      family === 'validation'
        ? async () => {
            await root.validate();
          }
        : undefined,
    assert: (expectation: ScenarioExpectation) => {
      assertCoreScenarioExpectation(root, {
        ...expectation,
        errors: undefined,
      });
      if (expectation.deliveryOrder)
        expect(delivered, 'deliveryOrder').toEqual(expectation.deliveryOrder);
      if (expectation.onChangeCount !== undefined)
        expect(onChangeCount, 'onChangeCount').toBe(expectation.onChangeCount);
      if (expectation.validationRequestCount !== undefined)
        expect(
          (Reflect.get(runtime, 'validationStamp') ?? 0) -
            validationRequestStamp,
          'validationRequestCount',
        ).toBe(expectation.validationRequestCount);
      if (expectation.onErrorCodes)
        expect(reported, 'onErrorCodes').toEqual(expectation.onErrorCodes);
      for (const [path, issues] of Object.entries(expectation.errors ?? {})) {
        const node = root.find(path);
        expect(node, `errors node ${path}`).not.toBeNull();
        expect(node?.errors, `errors ${path}`).toHaveLength(issues.length);
        expect(node?.errors, `errors ${path}`).toMatchObject(issues);
      }
    },
  };
}
